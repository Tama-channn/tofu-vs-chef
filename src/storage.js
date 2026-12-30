(function () {
  window.TofuGame = window.TofuGame || {};
  const CONFIG = window.TofuGame.CONFIG;

  const DEFAULT_SKIN_ID = CONFIG.SKINS[0].id; // 'silken_tofu'
  const DEFAULT_DIFFICULTY_ID = 'normal';

  function isDefaultUnlocked(levelId) {
    const id = Number(levelId);
    if (id === 1) return true;
    const lvl = CONFIG.LEVELS.find(l => l.id === id);
    return Boolean(lvl && lvl.unlockedByDefault);
  }

  function createDefaultSave() {
    const skillLevels = {};
    CONFIG.SKILLS.forEach(s => {
      skillLevels[s.id] = 0;
    });

    const levelProgress = {};
    CONFIG.LEVELS.forEach(lvl => {
      if (lvl.unlockedByDefault || lvl.id === 1) {
        levelProgress[lvl.id] = { unlocked: true, bestStars: 0, bestIntegrity: 0 };
      }
    });

    return {
      coins: CONFIG.START_COINS,
      tickets: CONFIG.START_TICKETS,
      unlockedSkins: [DEFAULT_SKIN_ID],
      equippedSkin: DEFAULT_SKIN_ID,
      skillLevels: skillLevels,
      levelProgress: levelProgress,
      pityEpic: 0,
      pityLegendary: 0,
      totalPulls: 0,
      muted: false,
      lightingMode: 'night',
      touchControlsMode: 'auto',
      touchButtonScale: 1.0,
      showFloorGuides: true,
      selectedLevel: 1,
      selectedDifficulty: DEFAULT_DIFFICULTY_ID
    };
  }

  function sanitizeSave(raw) {
    const def = createDefaultSave();
    if (!raw || typeof raw !== 'object') return def;

    const data = Object.assign({}, def, raw);

    // Numeric resources
    data.coins = Number.isFinite(raw.coins) && raw.coins >= 0 ? Math.floor(raw.coins) : def.coins;
    data.tickets = Number.isFinite(raw.tickets) && raw.tickets >= 0 ? Math.floor(raw.tickets) : def.tickets;
    data.pityEpic = Number.isFinite(raw.pityEpic) && raw.pityEpic >= 0 ? Math.floor(raw.pityEpic) : 0;
    data.pityLegendary = Number.isFinite(raw.pityLegendary) && raw.pityLegendary >= 0 ? Math.floor(raw.pityLegendary) : 0;
    data.totalPulls = Number.isFinite(raw.totalPulls) && raw.totalPulls >= 0 ? Math.floor(raw.totalPulls) : 0;
    data.muted = Boolean(raw.muted);
    data.lightingMode = raw.lightingMode === 'day' ? 'day' : 'night';
    data.touchControlsMode = (raw.touchControlsMode === 'on' || raw.touchControlsMode === 'off') ? raw.touchControlsMode : 'auto';
    data.touchButtonScale = Number.isFinite(raw.touchButtonScale) ? Math.max(0.7, Math.min(1.45, Number(raw.touchButtonScale))) : 1.0;
    data.showFloorGuides = raw.showFloorGuides === undefined ? true : Boolean(raw.showFloorGuides);

    // Skins
    const validSkinIds = new Set(CONFIG.SKINS.map(s => s.id));
    const unlockedSet = new Set([DEFAULT_SKIN_ID]);
    if (Array.isArray(raw.unlockedSkins)) {
      raw.unlockedSkins.forEach(id => {
        if (validSkinIds.has(id)) unlockedSet.add(id);
      });
    }
    data.unlockedSkins = Array.from(unlockedSet);
    data.equippedSkin = (validSkinIds.has(raw.equippedSkin) && unlockedSet.has(raw.equippedSkin))
      ? raw.equippedSkin
      : DEFAULT_SKIN_ID;

    // Skills
    const skillLevels = {};
    CONFIG.SKILLS.forEach(s => {
      const lv = raw.skillLevels && Number.isFinite(raw.skillLevels[s.id])
        ? Math.floor(raw.skillLevels[s.id])
        : 0;
      skillLevels[s.id] = Math.max(0, Math.min(s.maxLevel, lv));
    });
    data.skillLevels = skillLevels;

    // Level progress
    const levelProgress = {};
    CONFIG.LEVELS.forEach(lvl => {
      const defaultUnlocked = Boolean(lvl.unlockedByDefault || lvl.id === 1);
      const p = raw.levelProgress && raw.levelProgress[lvl.id];
      if (p && typeof p === 'object') {
        levelProgress[lvl.id] = {
          unlocked: defaultUnlocked ? true : Boolean(p.unlocked),
          bestStars: Math.max(0, Math.min(3, Math.floor(Number(p.bestStars) || 0))),
          bestIntegrity: Math.max(0, Math.min(100, Math.round(Number(p.bestIntegrity) || 0)))
        };
      } else if (defaultUnlocked) {
        levelProgress[lvl.id] = { unlocked: true, bestStars: 0, bestIntegrity: 0 };
      }
    });
    data.levelProgress = levelProgress;

    // Selections
    const validLevelIds = new Set(CONFIG.LEVELS.map(l => l.id));
    const selLevel = Number(raw.selectedLevel);
    data.selectedLevel = (validLevelIds.has(selLevel) && levelProgress[selLevel] && levelProgress[selLevel].unlocked)
      ? selLevel
      : 1;

    const validDiffIds = new Set(CONFIG.DIFFICULTIES.map(d => d.id));
    data.selectedDifficulty = validDiffIds.has(raw.selectedDifficulty)
      ? raw.selectedDifficulty
      : DEFAULT_DIFFICULTY_ID;

    return data;
  }

  let state = null;
  let storageAvailable = null;

  function canUseLocalStorage() {
    if (storageAvailable !== null) return storageAvailable;
    try {
      const testKey = '__tofu_storage_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      storageAvailable = true;
    } catch (e) {
      storageAvailable = false;
    }
    return storageAvailable;
  }

  function ensureLoaded() {
    if (!state) {
      Storage.load();
    }
    return state;
  }

  const Storage = {
    load: function () {
      if (canUseLocalStorage()) {
        try {
          const raw = window.localStorage.getItem(CONFIG.STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            state = sanitizeSave(parsed);
            return state;
          }
        } catch (e) {
          // Corrupted save - fall back to defaults
        }
      }
      state = createDefaultSave();
      return state;
    },

    save: function () {
      ensureLoaded();
      if (canUseLocalStorage()) {
        try {
          window.localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(state));
          return true;
        } catch (e) {
          return false;
        }
      }
      return false;
    },

    reset: function () {
      state = createDefaultSave();
      if (canUseLocalStorage()) {
        try {
          window.localStorage.removeItem(CONFIG.STORAGE_KEY);
        } catch (e) {
          // ignore
        }
      }
      Storage.save();
      return state;
    },

    getData: function () {
      return ensureLoaded();
    },

    // Coins
    getCoins: function () {
      return ensureLoaded().coins;
    },

    addCoins: function (n) {
      const amount = Math.floor(Number(n) || 0);
      if (amount <= 0) return ensureLoaded().coins;
      const data = ensureLoaded();
      data.coins += amount;
      Storage.save();
      return data.coins;
    },

    spendCoins: function (n) {
      const amount = Math.floor(Number(n) || 0);
      if (amount < 0) return false;
      const data = ensureLoaded();
      if (data.coins < amount) return false;
      data.coins -= amount;
      Storage.save();
      return true;
    },

    // Tickets
    getTickets: function () {
      return ensureLoaded().tickets;
    },

    addTickets: function (n) {
      const amount = Math.floor(Number(n) || 0);
      if (amount <= 0) return ensureLoaded().tickets;
      const data = ensureLoaded();
      data.tickets += amount;
      Storage.save();
      return data.tickets;
    },

    spendTickets: function (n) {
      const amount = Math.floor(Number(n) || 0);
      if (amount < 0) return false;
      const data = ensureLoaded();
      if (data.tickets < amount) return false;
      data.tickets -= amount;
      Storage.save();
      return true;
    },

    // Skins
    hasSkin: function (id) {
      return ensureLoaded().unlockedSkins.includes(id);
    },

    unlockSkin: function (id) {
      const exists = CONFIG.SKINS.some(s => s.id === id);
      if (!exists) return false;
      const data = ensureLoaded();
      if (data.unlockedSkins.includes(id)) return false;
      data.unlockedSkins.push(id);
      Storage.save();
      return true;
    },

    getEquippedSkin: function () {
      const data = ensureLoaded();
      return data.equippedSkin || DEFAULT_SKIN_ID;
    },

    equipSkin: function (id) {
      const data = ensureLoaded();
      if (!data.unlockedSkins.includes(id)) return false;
      data.equippedSkin = id;
      Storage.save();
      return true;
    },

    // Skills
    getSkillLevel: function (id) {
      const data = ensureLoaded();
      return data.skillLevels[id] || 0;
    },

    upgradeSkill: function (id) {
      const skill = CONFIG.SKILLS.find(s => s.id === id);
      if (!skill) {
        return { ok: false, error: 'Kỹ năng không tồn tại.', level: 0, cost: 0 };
      }
      const data = ensureLoaded();
      const current = data.skillLevels[id] || 0;
      if (current >= skill.maxLevel) {
        return { ok: false, error: 'Kỹ năng đã đạt cấp tối đa.', level: current, cost: 0 };
      }
      const cost = current === 0 ? skill.unlockCost : skill.upgradeCosts[current - 1];
      if (data.coins < cost) {
        return { ok: false, error: 'Không đủ xu để nâng cấp.', level: current, cost: cost };
      }
      data.coins -= cost;
      data.skillLevels[id] = current + 1;
      Storage.save();
      return { ok: true, level: current + 1, cost: cost };
    },

    // Level Progress
    recordLevelClear: function (levelId, stars, integrityPct) {
      const id = Number(levelId);
      const level = CONFIG.LEVELS.find(l => l.id === id);
      if (!level) return null;

      const data = ensureLoaded();
      const prev = data.levelProgress[id] || { unlocked: true, bestStars: 0, bestIntegrity: 0 };
      const clampedStars = Math.max(0, Math.min(3, Math.floor(Number(stars) || 0)));
      const clampedIntegrity = Math.max(0, Math.min(100, Math.round(Number(integrityPct) || 0)));

      data.levelProgress[id] = {
        unlocked: true,
        bestStars: Math.max(prev.bestStars || 0, clampedStars),
        bestIntegrity: Math.max(prev.bestIntegrity || 0, clampedIntegrity)
      };

      // Unlock next level
      const nextId = id + 1;
      let unlockedNext = false;
      if (CONFIG.LEVELS.some(l => l.id === nextId)) {
        if (!data.levelProgress[nextId] || !data.levelProgress[nextId].unlocked) {
          data.levelProgress[nextId] = {
            unlocked: true,
            bestStars: data.levelProgress[nextId] ? data.levelProgress[nextId].bestStars : 0,
            bestIntegrity: data.levelProgress[nextId] ? data.levelProgress[nextId].bestIntegrity : 0
          };
          unlockedNext = true;
        }
      }

      Storage.save();
      return {
        progress: Object.assign({}, data.levelProgress[id]),
        unlockedNext: unlockedNext
      };
    },

    isLevelUnlocked: function (levelId) {
      const id = Number(levelId);
      if (isDefaultUnlocked(id)) return true;
      const data = ensureLoaded();
      return Boolean(data.levelProgress[id] && data.levelProgress[id].unlocked);
    },

    getLevelProgress: function (levelId) {
      const id = Number(levelId);
      const data = ensureLoaded();
      if (data.levelProgress[id]) {
        return Object.assign({}, data.levelProgress[id]);
      }
      return {
        unlocked: isDefaultUnlocked(id),
        bestStars: 0,
        bestIntegrity: 0
      };
    },

    // Audio Mute
    isMuted: function () {
      return Boolean(ensureLoaded().muted);
    },

    setMuted: function (bool) {
      const data = ensureLoaded();
      data.muted = Boolean(bool);
      Storage.save();
      return data.muted;
    },

    // Lighting Mode ('night' | 'day')
    getLightingMode: function () {
      return ensureLoaded().lightingMode === 'day' ? 'day' : 'night';
    },

    setLightingMode: function (mode) {
      const data = ensureLoaded();
      data.lightingMode = mode === 'day' ? 'day' : 'night';
      Storage.save();
      return data.lightingMode;
    },

    // Settings
    getSettings: function () {
      const data = ensureLoaded();
      return {
        touchControlsMode: data.touchControlsMode || 'auto',
        touchButtonScale: Number.isFinite(data.touchButtonScale) ? data.touchButtonScale : 1.0,
        showFloorGuides: data.showFloorGuides === undefined ? true : Boolean(data.showFloorGuides)
      };
    },

    setTouchControlsMode: function (mode) {
      const data = ensureLoaded();
      data.touchControlsMode = (mode === 'on' || mode === 'off') ? mode : 'auto';
      Storage.save();
      return data.touchControlsMode;
    },

    setTouchButtonScale: function (scale) {
      const data = ensureLoaded();
      const val = Number(scale);
      data.touchButtonScale = Number.isFinite(val) ? Math.max(0.7, Math.min(1.45, val)) : 1.0;
      Storage.save();
      return data.touchButtonScale;
    },

    setShowFloorGuides: function (bool) {
      const data = ensureLoaded();
      data.showFloorGuides = Boolean(bool);
      Storage.save();
      return data.showFloorGuides;
    },

    // Selected Level & Difficulty
    getSelectedLevel: function () {
      const data = ensureLoaded();
      const id = data.selectedLevel || 1;
      return Storage.isLevelUnlocked(id) ? id : 1;
    },

    setSelectedLevel: function (id) {
      const numId = Number(id);
      if (!CONFIG.LEVELS.some(l => l.id === numId)) return false;
      if (!Storage.isLevelUnlocked(numId)) return false;
      const data = ensureLoaded();
      data.selectedLevel = numId;
      Storage.save();
      return true;
    },

    getSelectedDifficulty: function () {
      return ensureLoaded().selectedDifficulty || DEFAULT_DIFFICULTY_ID;
    },

    setSelectedDifficulty: function (id) {
      if (!CONFIG.DIFFICULTIES.some(d => d.id === id)) return false;
      const data = ensureLoaded();
      data.selectedDifficulty = id;
      Storage.save();
      return true;
    }
  };

  // Eagerly load on initialization
  Storage.load();

  window.TofuGame.Storage = Storage;
})();
