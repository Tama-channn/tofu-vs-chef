(function () {
  window.TofuGame = window.TofuGame || {};
  const CONFIG = window.TofuGame.CONFIG;
  const Storage = window.TofuGame.Storage;
  const Gacha = window.TofuGame.Gacha;

  let cb = {};
  let el = {};
  let currentFilter = 'all';
  let currentGachaTab = 'gacha';
  let currentTier = 'chef';
  let lastCombo = 0;
  let lastVictoryNextId = null;
  let phaseTimer = null;
  let flashTimer = null;
  let revealTimer = null;
  let pullLock = false;
  let hudSkillNodes = {};
  let activeTouchDirs = new Set();

  function qs(id) {
    return document.getElementById(id);
  }

  function formatNumber(n) {
    return Math.floor(Number(n) || 0).toLocaleString('vi-VN');
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(Number(sec) || 0));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return mins + ':' + (rem < 10 ? '0' : '') + rem;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createSkinSwatchHTML(skin, extraClass) {
    const cls = ['skin-swatch', 'style-' + skin.style];
    if (extraClass) cls.push(extraClass);
    return (
      '<div class="' + cls.join(' ') + '" style="background:' + skin.color + ';">' +
      '<div class="swatch-eyes"></div>' +
      '</div>'
    );
  }

  function formatCostText(cost) {
    const parts = [];
    if (cost.ticketsUsed > 0) parts.push(cost.ticketsUsed + ' 🎟️');
    if (cost.coinsUsed > 0) parts.push(formatNumber(cost.coinsUsed) + ' 🪙');
    return parts.length ? parts.join(' + ') : 'Miễn phí';
  }

  function cacheElements() {
    el = {
      slowmoVignette: qs('slowmo-vignette'),
      screenFlash: qs('screen-flash'),
      toastContainer: qs('toast-container'),

      // Screens
      screenMenu: qs('screen-menu'),
      screenHud: qs('screen-hud'),
      screenPaused: qs('screen-paused'),
      screenVictory: qs('screen-victory'),
      screenGameOver: qs('screen-gameover'),

      // Menu
      menuCoins: qs('menu-coins'),
      menuTickets: qs('menu-tickets'),
      menuEquippedSwatch: qs('menu-equipped-swatch'),
      menuEquippedName: qs('menu-equipped-name'),
      btnEquippedChip: qs('btn-equipped-chip'),
      btnMenuLighting: qs('btn-menu-lighting'),
      btnMenuSettings: qs('btn-menu-settings'),
      btnMenuMute: qs('btn-menu-mute'),
      btnResetSave: qs('btn-reset-save'),
      difficultyPills: qs('difficulty-pills'),
      difficultyDesc: qs('difficulty-desc'),
      tierTabChef: qs('tier-tab-chef'),
      tierTabAnime: qs('tier-tab-anime'),
      levelGrid: qs('level-grid'),
      selectedLevelSummary: qs('selected-level-summary'),
      btnPlay: qs('btn-play'),
      btnPlayLabel: qs('btn-play-label'),
      btnOpenGacha: qs('btn-open-gacha'),
      btnOpenSkills: qs('btn-open-skills'),

      // HUD
      hudIntegrityText: qs('hud-integrity-text'),
      hudIntegrityFill: qs('hud-integrity-fill'),
      hudShieldRow: qs('hud-shield-row'),
      hudShieldCharges: qs('hud-shield-charges'),
      hudLevelName: qs('hud-level-name'),
      hudTimeLeft: qs('hud-time-left'),
      hudProgressFill: qs('hud-progress-fill'),
      hudCombo: qs('hud-combo'),
      hudComboValue: qs('hud-combo-value'),
      btnHudLighting: qs('btn-hud-lighting'),
      btnHudSettings: qs('btn-hud-settings'),
      btnHudMute: qs('btn-hud-mute'),
      btnHudPause: qs('btn-hud-pause'),
      phaseBanner: qs('phase-banner'),
      phaseBannerText: qs('phase-banner-text'),
      hudSkills: qs('hud-skills'),

      // Touch controls
      btnTouchLeft: qs('btn-touch-left'),
      btnTouchRight: qs('btn-touch-right'),
      btnTouchJump: qs('btn-touch-jump'),

      // Pause
      btnResume: qs('btn-resume'),
      btnPauseRetry: qs('btn-pause-retry'),
      btnPauseMenu: qs('btn-pause-menu'),

      // Victory
      victoryLevelLabel: qs('victory-level-label'),
      victoryStars: qs('victory-stars'),
      victoryIntegrity: qs('victory-integrity'),
      victoryBaseCoins: qs('victory-base-coins'),
      victoryBonusCoins: qs('victory-bonus-coins'),
      victoryTotalCoins: qs('victory-total-coins'),
      victoryTickets: qs('victory-tickets'),
      btnVictoryNext: qs('btn-victory-next'),
      btnVictoryGacha: qs('btn-victory-gacha'),
      btnVictoryMenu: qs('btn-victory-menu'),

      // Game Over
      gameoverLevelLabel: qs('gameover-level-label'),
      gameoverSurvived: qs('gameover-survived'),
      gameoverDuration: qs('gameover-duration'),
      gameoverProgressFill: qs('gameover-progress-fill'),
      btnGameoverRetry: qs('btn-gameover-retry'),
      btnGameoverSkills: qs('btn-gameover-skills'),
      btnGameoverMenu: qs('btn-gameover-menu'),

      // Gacha & Wardrobe Modal
      modalGacha: qs('modal-gacha'),
      gachaCoins: qs('gacha-coins'),
      gachaTickets: qs('gacha-tickets'),
      tabBtnGacha: qs('tab-btn-gacha'),
      tabBtnWardrobe: qs('tab-btn-wardrobe'),
      tabPanelGacha: qs('tab-panel-gacha'),
      tabPanelWardrobe: qs('tab-panel-wardrobe'),
      wardrobeOwnedCount: qs('wardrobe-owned-count'),
      gachaponMachine: qs('gachapon-machine'),
      pityEpicText: qs('pity-epic-text'),
      pityEpicFill: qs('pity-epic-fill'),
      pityLegendaryText: qs('pity-legendary-text'),
      pityLegendaryFill: qs('pity-legendary-fill'),
      pityTotalPulls: qs('pity-total-pulls'),
      gachaRatesGrid: qs('gacha-rates-grid'),
      btnPull1: qs('btn-pull-1'),
      btnPull10: qs('btn-pull-10'),
      pull1Cost: qs('pull-1-cost'),
      pull10Cost: qs('pull-10-cost'),
      wardrobeFilters: qs('wardrobe-filters'),
      wardrobeGrid: qs('wardrobe-grid'),

      // Reveal Modal
      modalReveal: qs('modal-reveal'),
      modalSettings: qs('modal-settings'),
      settingTouchMode: qs('setting-touch-mode'),
      settingTouchScale: qs('setting-touch-scale'),
      settingScaleValue: qs('setting-scale-value'),
      settingFloorGuides: qs('setting-floor-guides'),
      revealTitle: qs('reveal-title'),
      revealGrid: qs('reveal-grid'),
      revealRefundBanner: qs('reveal-refund-banner'),
      revealRefundAmount: qs('reveal-refund-amount'),
      btnRevealClose: qs('btn-reveal-close'),

      // Skill Shop Modal
      modalSkills: qs('modal-skills'),
      skillsCoins: qs('skills-coins'),
      skillsShopGrid: qs('skills-shop-grid'),

      // Confirm Reset Modal
      modalConfirmReset: qs('modal-confirm-reset'),
      btnCancelReset: qs('btn-cancel-reset'),
      btnConfirmReset: qs('btn-confirm-reset')
    };
  }

  function emitTouchDir() {
    if (!cb.onTouchMove) return;
    const hasLeft = activeTouchDirs.has(-1);
    const hasRight = activeTouchDirs.has(1);
    let dir = 0;
    if (hasLeft && !hasRight) dir = -1;
    else if (hasRight && !hasLeft) dir = 1;
    cb.onTouchMove(dir);
  }

  function bindTouchDirection(btn, dir) {
    if (!btn) return;
    const press = function (e) {
      e.preventDefault();
      activeTouchDirs.add(dir);
      btn.classList.add('pressed');
      emitTouchDir();
    };
    const release = function (e) {
      if (e) e.preventDefault();
      if (activeTouchDirs.delete(dir)) {
        btn.classList.remove('pressed');
        emitTouchDir();
      }
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
  }

  function buildHudSkills() {
    if (!el.hudSkills) return;
    el.hudSkills.innerHTML = '';
    hudSkillNodes = {};

    CONFIG.SKILLS.forEach(skill => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-btn';
      btn.style.setProperty('--skill-color', skill.color);
      btn.setAttribute('data-skill-id', skill.id);
      btn.innerHTML =
        '<span class="skill-key">' + skill.key + '</span>' +
        '<span class="skill-lv-chip" data-role="lv">Lv1</span>' +
        '<span class="skill-icon">' + skill.icon + '</span>' +
        '<span class="skill-name">' + escapeHtml(skill.shortName) + '</span>' +
        '<div class="skill-cd-overlay">' +
          '<div class="skill-cd-fill" data-role="cd-fill" style="height:0%"></div>' +
          '<span class="skill-cd-timer" data-role="cd-text"></span>' +
        '</div>' +
        '<div class="skill-lock-overlay hidden" data-role="lock">🔒</div>';

      btn.addEventListener('click', function () {
        if (cb.onTriggerSkill) cb.onTriggerSkill(skill.id);
      });

      el.hudSkills.appendChild(btn);
      hudSkillNodes[skill.id] = {
        btn: btn,
        lv: btn.querySelector('[data-role="lv"]'),
        cdFill: btn.querySelector('[data-role="cd-fill"]'),
        cdText: btn.querySelector('[data-role="cd-text"]'),
        lock: btn.querySelector('[data-role="lock"]')
      };
    });
  }

  function syncHudSkillOwnership() {
    CONFIG.SKILLS.forEach(skill => {
      const node = hudSkillNodes[skill.id];
      if (!node) return;
      const lv = Storage.getSkillLevel(skill.id);
      if (lv <= 0) {
        node.btn.classList.add('locked');
        node.btn.classList.remove('ready', 'on-cooldown', 'active-skill');
        node.lock.classList.remove('hidden');
        node.lv.textContent = 'Khóa';
      } else {
        node.btn.classList.remove('locked');
        node.lock.classList.add('hidden');
        node.lv.textContent = 'C' + lv;
      }
    });
  }

  function renderDifficultyPills() {
    if (!el.difficultyPills) return;
    const selectedId = Storage.getSelectedDifficulty();
    el.difficultyPills.innerHTML = '';

    CONFIG.DIFFICULTIES.forEach(diff => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'diff-pill' + (diff.id === selectedId ? ' active' : '');
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', diff.id === selectedId ? 'true' : 'false');
      if (diff.id === selectedId) {
        btn.style.background = diff.color;
      }
      btn.innerHTML =
        '<span class="diff-dot" style="background:' + (diff.id === selectedId ? '#fffdf5' : diff.color) + '"></span>' +
        '<span>' + escapeHtml(diff.name) + '</span>';

      btn.addEventListener('click', function () {
        Storage.setSelectedDifficulty(diff.id);
        renderDifficultyPills();
        updatePlayButtonLabel();
      });

      el.difficultyPills.appendChild(btn);
    });

    const activeDiff = CONFIG.getDifficulty(selectedId);
    if (el.difficultyDesc) {
      el.difficultyDesc.textContent = activeDiff.desc + ' • Thưởng x' + activeDiff.rewardMult;
    }
  }

  function isAnimeLevel(level) {
    return Boolean(level && (level.tier === 'anime' || level.id >= 6));
  }

  function renderTierTabs() {
    const isAnime = currentTier === 'anime';
    if (el.tierTabChef) {
      el.tierTabChef.classList.toggle('active', !isAnime);
      el.tierTabChef.setAttribute('aria-selected', !isAnime ? 'true' : 'false');
    }
    if (el.tierTabAnime) {
      el.tierTabAnime.classList.toggle('active', isAnime);
      el.tierTabAnime.setAttribute('aria-selected', isAnime ? 'true' : 'false');
    }
  }

  function setTierTab(tier) {
    currentTier = tier === 'anime' ? 'anime' : 'chef';
    renderTierTabs();
    renderLevelCards();
  }

  function renderLevelCards() {
    if (!el.levelGrid) return;
    const selectedId = Storage.getSelectedLevel();
    el.levelGrid.innerHTML = '';

    const visibleLevels = CONFIG.LEVELS.filter(level =>
      currentTier === 'anime' ? isAnimeLevel(level) : !isAnimeLevel(level)
    );

    visibleLevels.forEach(level => {
      const prog = Storage.getLevelProgress(level.id);
      const unlocked = Storage.isLevelUnlocked(level.id);
      const isSelected = level.id === selectedId;
      const animeFloor = isAnimeLevel(level);
      const boss = animeFloor && CONFIG.getBoss ? CONFIG.getBoss(level.bossId) : null;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'level-card' +
        (animeFloor ? ' anime-card' : '') +
        (isSelected ? ' selected' : '') +
        (!unlocked ? ' locked' : '');
      card.disabled = !unlocked;
      if (boss && boss.badgeColor) {
        card.style.setProperty('--boss-color', boss.badgeColor);
      }

      let starsHtml = '';
      for (let i = 1; i <= 3; i++) {
        starsHtml += '<span class="' + (prog.bestStars >= i ? 'lit' : '') + '">★</span>';
      }

      if (animeFloor && boss) {
        const displayName = boss.name || level.name;
        card.innerHTML =
          '<div class="level-boss-head">' +
            '<span class="level-boss-icon" aria-hidden="true">' + escapeHtml(boss.icon || '⚔️') + '</span>' +
            '<span class="level-num">' + level.id + '</span>' +
          '</div>' +
          '<span class="level-anime-pill">' + escapeHtml(boss.anime || 'Anime Tower') + '</span>' +
          '<span class="level-name">' + escapeHtml(displayName) + '</span>' +
          '<span class="level-stars">' + starsHtml + '</span>' +
          '<div class="level-meta-row">' +
            '<span class="level-duration-mini">⏱ ' + level.duration + 's</span>' +
            '<span class="level-reward-mini">+' + level.rewardCoins + ' 🪙</span>' +
          '</div>' +
          (!unlocked ? '<div class="level-lock-badge">🔒<span>Qua tầng ' + (level.id - 1) + '</span></div>' : '');
      } else {
        card.innerHTML =
          '<span class="level-num">' + level.id + '</span>' +
          '<span class="level-name">' + escapeHtml(level.name) + '</span>' +
          '<span class="level-stars">' + starsHtml + '</span>' +
          '<span class="level-reward-mini">+' + level.rewardCoins + ' 🪙</span>' +
          (!unlocked ? '<div class="level-lock-badge">🔒<span>Qua màn ' + (level.id - 1) + '</span></div>' : '');
      }

      if (unlocked) {
        card.addEventListener('click', function () {
          Storage.setSelectedLevel(level.id);
          renderLevelCards();
          updatePlayButtonLabel();
        });
      }

      el.levelGrid.appendChild(card);
    });

    updatePlayButtonLabel();
  }

  function updatePlayButtonLabel() {
    const level = CONFIG.getLevel(Storage.getSelectedLevel());
    const animeFloor = isAnimeLevel(level);
    const boss = animeFloor && CONFIG.getBoss ? CONFIG.getBoss(level.bossId) : null;
    if (el.selectedLevelSummary) {
      el.selectedLevelSummary.textContent = animeFloor
        ? ('Tầng ' + level.id + ' • ' + level.duration + ' giây' + (boss ? ' • ' + boss.name : ''))
        : ('Màn ' + level.id + ' • ' + level.duration + ' giây');
    }
    if (el.btnPlayLabel) {
      el.btnPlayLabel.textContent = animeFloor ? ('CHINH PHỤC TẦNG ' + level.id) : ('CHƠI MÀN ' + level.id);
    }
  }

  function renderMuteIcons() {
    const muted = Storage.isMuted();
    const icons = document.querySelectorAll('.mute-icon');
    icons.forEach(node => {
      node.textContent = muted ? '🔇' : '🔊';
    });
  }

  function renderEquippedChip() {
    const skin = CONFIG.getSkin(Storage.getEquippedSkin());
    if (el.menuEquippedName) el.menuEquippedName.textContent = skin.name;
    if (el.menuEquippedSwatch) {
      el.menuEquippedSwatch.style.background = skin.color;
      el.menuEquippedSwatch.style.borderColor = skin.accentColor || 'rgba(59,42,30,0.2)';
    }
  }

  function renderCurrencies() {
    const coins = formatNumber(Storage.getCoins());
    const tickets = formatNumber(Storage.getTickets());
    if (el.menuCoins) el.menuCoins.textContent = coins;
    if (el.menuTickets) el.menuTickets.textContent = tickets;
    if (el.gachaCoins) el.gachaCoins.textContent = coins;
    if (el.gachaTickets) el.gachaTickets.textContent = tickets;
    if (el.skillsCoins) el.skillsCoins.textContent = coins;
  }

  function renderGachaRates() {
    if (!el.gachaRatesGrid) return;
    const order = ['common', 'rare', 'epic', 'legendary'];
    el.gachaRatesGrid.innerHTML = order.map(rarity => {
      const meta = CONFIG.RARITY_META[rarity];
      const pct = Math.round(CONFIG.GACHA_RATES[rarity] * 100);
      const refund = CONFIG.GACHA_DUPLICATE_REFUND[rarity];
      return (
        '<div class="rate-item" style="background:' + meta.bg + '; border-color:' + meta.color + ';">' +
          '<span style="color:' + meta.color + ';">● ' + escapeHtml(meta.label) + '</span>' +
          '<span class="rate-meta">' +
            '<strong>' + pct + '%</strong>' +
            '<span style="color:var(--ink-muted)">Trùng +' + refund + '🪙</span>' +
          '</span>' +
        '</div>'
      );
    }).join('');
  }

  function renderGachaPanel() {
    const pity = Gacha.getPityStatus();
    if (el.pityEpicText) el.pityEpicText.textContent = pity.pityEpic + '/' + pity.epicMax;
    if (el.pityEpicFill) el.pityEpicFill.style.width = Math.min(100, (pity.pityEpic / pity.epicMax) * 100) + '%';
    if (el.pityLegendaryText) el.pityLegendaryText.textContent = pity.pityLegendary + '/' + pity.legendaryMax;
    if (el.pityLegendaryFill) el.pityLegendaryFill.style.width = Math.min(100, (pity.pityLegendary / pity.legendaryMax) * 100) + '%';
    if (el.pityTotalPulls) el.pityTotalPulls.textContent = formatNumber(pity.totalPulls);

    const c1 = Gacha.getCostBreakdown(1);
    const c10 = Gacha.getCostBreakdown(10);
    if (el.pull1Cost) el.pull1Cost.textContent = formatCostText(c1);
    if (el.pull10Cost) el.pull10Cost.textContent = formatCostText(c10);
    if (el.btnPull1) el.btnPull1.disabled = !c1.canAfford;
    if (el.btnPull10) el.btnPull10.disabled = !c10.canAfford;

    const ownedCount = Storage.getData().unlockedSkins.length;
    if (el.wardrobeOwnedCount) {
      el.wardrobeOwnedCount.textContent = ownedCount + '/' + CONFIG.SKINS.length;
    }
  }

  function renderWardrobeFilters() {
    if (!el.wardrobeFilters) return;
    const filters = [
      { id: 'all', label: 'Tất cả' },
      { id: 'common', label: CONFIG.RARITY_META.common.label },
      { id: 'rare', label: CONFIG.RARITY_META.rare.label },
      { id: 'epic', label: CONFIG.RARITY_META.epic.label },
      { id: 'legendary', label: CONFIG.RARITY_META.legendary.label }
    ];
    el.wardrobeFilters.innerHTML = '';
    filters.forEach(f => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-chip' + (currentFilter === f.id ? ' active' : '');
      btn.textContent = f.label;
      btn.addEventListener('click', function () {
        currentFilter = f.id;
        renderWardrobeFilters();
        renderWardrobeGrid();
      });
      el.wardrobeFilters.appendChild(btn);
    });
  }

  function renderWardrobeGrid() {
    if (!el.wardrobeGrid) return;
    const equippedId = Storage.getEquippedSkin();
    const list = currentFilter === 'all'
      ? CONFIG.SKINS
      : CONFIG.SKINS.filter(s => s.rarity === currentFilter);

    el.wardrobeGrid.innerHTML = '';
    list.forEach(skin => {
      const owned = Storage.hasSkin(skin.id);
      const isEquipped = skin.id === equippedId;
      const meta = CONFIG.RARITY_META[skin.rarity];

      const card = document.createElement('div');
      card.className = 'skin-card rarity-' + skin.rarity + (owned ? ' owned' : ' locked') + (isEquipped ? ' equipped' : '');

      let btnHtml = '';
      if (isEquipped) {
        btnHtml = '<button type="button" class="skin-action-btn equipped" disabled>✓ Đang dùng</button>';
      } else if (owned) {
        btnHtml = '<button type="button" class="skin-action-btn equip" data-equip="' + skin.id + '">Trang bị</button>';
      } else {
        btnHtml = '<button type="button" class="skin-action-btn locked" disabled>🔒 Quay Gacha</button>';
      }

      card.innerHTML =
        '<span class="skin-rarity-badge" style="color:' + meta.color + '; background:' + meta.bg + ';">' + escapeHtml(meta.label) + '</span>' +
        createSkinSwatchHTML(skin) +
        '<div class="skin-name">' + escapeHtml(skin.name) + '</div>' +
        '<div class="skin-desc">' + escapeHtml(skin.desc) + '</div>' +
        btnHtml;

      const equipBtn = card.querySelector('[data-equip]');
      if (equipBtn) {
        equipBtn.addEventListener('click', function () {
          if (Storage.equipSkin(skin.id)) {
            if (cb.onEquipSkin) cb.onEquipSkin(skin.id);
            renderWardrobeGrid();
            renderEquippedChip();
            UI.toast('Đã trang bị ' + skin.name + '!', 'success');
          }
        });
      }

      el.wardrobeGrid.appendChild(card);
    });
  }

  function setGachaTab(tab) {
    currentGachaTab = tab === 'wardrobe' ? 'wardrobe' : 'gacha';
    const isGacha = currentGachaTab === 'gacha';
    el.tabBtnGacha.classList.toggle('active', isGacha);
    el.tabBtnGacha.setAttribute('aria-selected', isGacha ? 'true' : 'false');
    el.tabBtnWardrobe.classList.toggle('active', !isGacha);
    el.tabBtnWardrobe.setAttribute('aria-selected', !isGacha ? 'true' : 'false');
    el.tabPanelGacha.classList.toggle('active', isGacha);
    el.tabPanelWardrobe.classList.toggle('active', !isGacha);

    if (isGacha) {
      renderGachaPanel();
    } else {
      renderWardrobeFilters();
      renderWardrobeGrid();
    }
  }

  function handlePull(count) {
    if (pullLock) return;
    const cost = Gacha.getCostBreakdown(count);
    if (!cost.canAfford) {
      UI.toast('Không đủ xu hoặc vé quay!', 'error');
      return;
    }

    const res = Gacha.pull(count);
    if (!res.ok) {
      UI.toast(res.error || 'Quay Gacha thất bại!', 'error');
      return;
    }

    pullLock = true;
    if (el.gachaponMachine) {
      el.gachaponMachine.classList.remove('shaking');
      // force reflow to restart animation
      void el.gachaponMachine.offsetWidth;
      el.gachaponMachine.classList.add('shaking');
    }

    UI.refreshMeta();

    if (revealTimer) {
      window.clearTimeout(revealTimer);
      revealTimer = null;
    }
    revealTimer = window.setTimeout(function () {
      revealTimer = null;
      pullLock = false;
      showRevealModal(res);
    }, 420);
  }

  function showRevealModal(res) {
    if (!el.modalReveal || !el.revealGrid) return;
    const isSingle = res.results.length === 1;
    el.revealGrid.className = 'reveal-grid' + (isSingle ? ' single' : '');
    el.revealGrid.innerHTML = '';

    let hasLegendary = false;
    res.results.forEach((entry, idx) => {
      const skin = entry.skin;
      const meta = CONFIG.RARITY_META[skin.rarity];
      if (skin.rarity === 'legendary') hasLegendary = true;

      const card = document.createElement('div');
      card.className = 'reveal-card rarity-' + skin.rarity;
      card.style.animationDelay = (idx * 0.06) + 's';

      card.innerHTML =
        (entry.isNew ? '<span class="badge-new">MỚI!</span>' : '') +
        '<span class="skin-rarity-badge" style="color:' + meta.color + '; background:' + meta.bg + ';">' + escapeHtml(meta.label) + '</span>' +
        createSkinSwatchHTML(skin) +
        '<div class="skin-name">' + escapeHtml(skin.name) + '</div>' +
        (entry.isNew
          ? '<span style="font-size:0.72rem;font-weight:800;color:var(--emerald-dark)">Đã mở khóa!</span>'
          : '<span class="badge-dup">Trùng +' + entry.refundCoins + ' 🪙</span>');

      el.revealGrid.appendChild(card);
    });

    if (el.revealTitle) {
      el.revealTitle.textContent = hasLegendary
        ? '✨ TRÚNG HUYỀN THOẠI! ✨'
        : (isSingle ? 'Kết quả quay Gacha!' : 'Chúc mừng nhận 10 viên Gacha!');
    }

    if (el.revealRefundBanner && el.revealRefundAmount) {
      if (res.totalRefund > 0) {
        el.revealRefundAmount.textContent = '+' + formatNumber(res.totalRefund) + ' 🪙';
        el.revealRefundBanner.classList.remove('hidden');
      } else {
        el.revealRefundBanner.classList.add('hidden');
      }
    }

    el.modalReveal.classList.remove('hidden');
    if (hasLegendary) {
      UI.toast('🎉 Chúc mừng! Bạn vừa quay ra skin HUYỀN THOẠI!', 'warn');
    }
  }

  function formatSkillEffectSummary(skill, stats) {
    if (skill.id === 'time_slow') {
      return 'Chậm ' + stats.duration + 's • Tốc độ ' + Math.round(stats.slowFactor * 100) + '%';
    }
    if (skill.id === 'teleport') {
      return 'Miễn nhiễm ' + stats.duration + 's';
    }
    if (skill.id === 'iron_shield') {
      return stats.charges + ' lần chặn • ' + stats.duration + 's';
    }
    if (skill.id === 'tofu_regen') {
      return 'Hồi +' + stats.heal + '% đậu hũ';
    }
    return '';
  }

  function renderSkillsShop() {
    if (!el.skillsShopGrid) return;
    const coins = Storage.getCoins();
    el.skillsShopGrid.innerHTML = '';

    CONFIG.SKILLS.forEach(skill => {
      const lv = Storage.getSkillLevel(skill.id);
      const isMax = lv >= skill.maxLevel;
      const nextCost = isMax ? 0 : (lv === 0 ? skill.unlockCost : skill.upgradeCosts[lv - 1]);
      const canAfford = !isMax && coins >= nextCost;

      const curStats = lv > 0 ? CONFIG.getSkillStats(skill.id, lv) : null;
      const nextStats = !isMax ? CONFIG.getSkillStats(skill.id, lv + 1) : null;

      let pipsHtml = '';
      for (let i = 1; i <= skill.maxLevel; i++) {
        pipsHtml += '<span class="skill-pip' + (i <= lv ? ' filled' : '') + '"></span>';
      }

      let statsHtml = '';
      if (curStats) {
        statsHtml +=
          '<div class="skill-stat-row"><span>Hiện tại (Cấp ' + lv + '):</span><strong>' + escapeHtml(formatSkillEffectSummary(skill, curStats)) + '</strong></div>' +
          '<div class="skill-stat-row"><span>Hồi chiêu:</span><strong>' + curStats.cooldown + 's</strong></div>';
      } else {
        statsHtml += '<div class="skill-stat-row"><span>Trạng thái:</span><strong style="color:var(--vermilion)">Chưa mở khóa</strong></div>';
      }

      if (nextStats) {
        statsHtml +=
          '<div class="skill-stat-row skill-stat-next"><span>' + (lv === 0 ? 'Khi mở khóa:' : 'Cấp ' + (lv + 1) + ':') + '</span><span>' + escapeHtml(formatSkillEffectSummary(skill, nextStats)) + ' • CD ' + nextStats.cooldown + 's</span></div>';
      }

      const btnLabel = isMax
        ? '✓ ĐÃ TỐI ĐA'
        : (lv === 0 ? 'Mở khóa • ' + formatNumber(nextCost) + ' 🪙' : 'Nâng Cấp ' + (lv + 1) + ' • ' + formatNumber(nextCost) + ' 🪙');

      const btnClass = isMax ? 'btn btn-bamboo skill-shop-btn' : (lv === 0 ? 'btn btn-primary skill-shop-btn' : 'btn btn-success skill-shop-btn');

      const card = document.createElement('div');
      card.className = 'skill-shop-card';
      card.style.setProperty('--skill-color', skill.color);
      card.innerHTML =
        '<div class="skill-shop-head">' +
          '<div class="skill-shop-icon" style="background:' + skill.color + '20; color:' + skill.color + '; border-color:' + skill.color + '55;">' + skill.icon + '</div>' +
          '<div>' +
            '<div class="skill-shop-title-row">' +
              '<span class="skill-shop-name">' + escapeHtml(skill.name) + '</span>' +
              '<span class="skill-hotkey-pill">Phím ' + skill.key + '</span>' +
            '</div>' +
            '<div class="skill-pips">' + pipsHtml + '</div>' +
          '</div>' +
        '</div>' +
        '<p class="skill-shop-desc">' + escapeHtml(skill.desc) + '</p>' +
        '<div class="skill-stats-box">' + statsHtml + '</div>' +
        '<button type="button" class="' + btnClass + '"' + (isMax || !canAfford ? ' disabled' : '') + '>' + btnLabel + '</button>';

      const buyBtn = card.querySelector('.skill-shop-btn');
      if (!isMax && canAfford) {
        buyBtn.addEventListener('click', function () {
          const res = Storage.upgradeSkill(skill.id);
          if (res.ok) {
            UI.refreshMeta();
            renderSkillsShop();
            UI.toast((res.level === 1 ? 'Đã mở khóa ' : 'Đã nâng cấp ') + skill.name + ' (Cấp ' + res.level + ')!', 'success');
          } else {
            UI.toast(res.error || 'Không thể nâng cấp!', 'error');
          }
        });
      }

      el.skillsShopGrid.appendChild(card);
    });
  }

  function bindEvents() {
    // Menu
    if (el.btnPlay) {
      el.btnPlay.addEventListener('click', function () {
        if (cb.onStartLevel) {
          cb.onStartLevel(Storage.getSelectedLevel(), Storage.getSelectedDifficulty());
        }
      });
    }
    if (el.tierTabChef) {
      el.tierTabChef.addEventListener('click', function () { setTierTab('chef'); });
    }
    if (el.tierTabAnime) {
      el.tierTabAnime.addEventListener('click', function () { setTierTab('anime'); });
    }
    if (el.btnOpenGacha) {
      el.btnOpenGacha.addEventListener('click', function () { UI.openGachaShop('gacha'); });
    }
    if (el.btnEquippedChip) {
      el.btnEquippedChip.addEventListener('click', function () { UI.openGachaShop('wardrobe'); });
    }
    if (el.btnOpenSkills) {
      el.btnOpenSkills.addEventListener('click', function () { UI.openSkillShop(); });
    }
    if (el.btnMenuLighting) {
      el.btnMenuLighting.addEventListener('click', function () {
        if (cb.onToggleLighting) cb.onToggleLighting();
      });
    }
    if (el.btnHudLighting) {
      el.btnHudLighting.addEventListener('click', function () {
        if (cb.onToggleLighting) cb.onToggleLighting();
      });
    }
    if (el.btnMenuSettings) {
      el.btnMenuSettings.addEventListener('click', function () { UI.openSettings(); });
    }
    if (el.btnHudSettings) {
      el.btnHudSettings.addEventListener('click', function () { UI.openSettings(); });
    }
    if (el.settingTouchMode) {
      el.settingTouchMode.querySelectorAll('.setting-pill').forEach(btn => {
        btn.addEventListener('click', function () {
          const mode = btn.getAttribute('data-mode') || 'auto';
          if (Storage.setTouchControlsMode) Storage.setTouchControlsMode(mode);
          UI.applySettings();
          if (cb.onSettingsChange) cb.onSettingsChange(Storage.getSettings());
        });
      });
    }
    if (el.settingTouchScale) {
      el.settingTouchScale.addEventListener('input', function () {
        const val = Number(el.settingTouchScale.value);
        if (Storage.setTouchButtonScale) Storage.setTouchButtonScale(val);
        UI.applySettings();
        if (cb.onSettingsChange) cb.onSettingsChange(Storage.getSettings());
      });
    }
    if (el.settingFloorGuides) {
      el.settingFloorGuides.addEventListener('click', function () {
        const s = Storage.getSettings ? Storage.getSettings() : { showFloorGuides: true };
        const next = !s.showFloorGuides;
        if (Storage.setShowFloorGuides) Storage.setShowFloorGuides(next);
        UI.applySettings();
        if (cb.onSettingsChange) cb.onSettingsChange(Storage.getSettings());
      });
    }
    if (el.btnMenuMute) {
      el.btnMenuMute.addEventListener('click', function () {
        if (cb.onToggleMute) cb.onToggleMute();
        else { Storage.setMuted(!Storage.isMuted()); renderMuteIcons(); }
      });
    }
    if (el.btnHudMute) {
      el.btnHudMute.addEventListener('click', function () {
        if (cb.onToggleMute) cb.onToggleMute();
        else { Storage.setMuted(!Storage.isMuted()); renderMuteIcons(); }
      });
    }
    if (el.btnResetSave) {
      el.btnResetSave.addEventListener('click', function () {
        el.modalConfirmReset.classList.remove('hidden');
      });
    }
    if (el.btnCancelReset) {
      el.btnCancelReset.addEventListener('click', function () {
        el.modalConfirmReset.classList.add('hidden');
      });
    }
    if (el.btnConfirmReset) {
      el.btnConfirmReset.addEventListener('click', function () {
        Storage.reset();
        el.modalConfirmReset.classList.add('hidden');
        if (cb.onEquipSkin) cb.onEquipSkin(Storage.getEquippedSkin());
        UI.refreshMeta();
        UI.toast('Đã đặt lại toàn bộ dữ liệu!', 'info');
      });
    }

    // HUD pause
    if (el.btnHudPause) {
      el.btnHudPause.addEventListener('click', function () {
        if (cb.onPause) cb.onPause();
      });
    }

    // Touch controls
    bindTouchDirection(el.btnTouchLeft, -1);
    bindTouchDirection(el.btnTouchRight, 1);
    if (el.btnTouchJump) {
      el.btnTouchJump.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        el.btnTouchJump.classList.add('pressed');
        if (cb.onTouchJump) cb.onTouchJump();
      });
      const releaseJump = function () { el.btnTouchJump.classList.remove('pressed'); };
      el.btnTouchJump.addEventListener('pointerup', releaseJump);
      el.btnTouchJump.addEventListener('pointercancel', releaseJump);
      el.btnTouchJump.addEventListener('pointerleave', releaseJump);
    }

    // Pause modal
    if (el.btnResume) {
      el.btnResume.addEventListener('click', function () { if (cb.onResume) cb.onResume(); });
    }
    if (el.btnPauseRetry) {
      el.btnPauseRetry.addEventListener('click', function () { if (cb.onRetry) cb.onRetry(); });
    }
    if (el.btnPauseMenu) {
      el.btnPauseMenu.addEventListener('click', function () { if (cb.onReturnMenu) cb.onReturnMenu(); });
    }

    // Victory modal
    if (el.btnVictoryNext) {
      el.btnVictoryNext.addEventListener('click', function () {
        if (lastVictoryNextId && Storage.isLevelUnlocked(lastVictoryNextId)) {
          Storage.setSelectedLevel(lastVictoryNextId);
          if (cb.onStartLevel) cb.onStartLevel(lastVictoryNextId, Storage.getSelectedDifficulty());
        } else if (cb.onRetry) {
          cb.onRetry();
        }
      });
    }
    if (el.btnVictoryGacha) {
      el.btnVictoryGacha.addEventListener('click', function () { UI.openGachaShop('gacha'); });
    }
    if (el.btnVictoryMenu) {
      el.btnVictoryMenu.addEventListener('click', function () { if (cb.onReturnMenu) cb.onReturnMenu(); });
    }

    // Game Over modal
    if (el.btnGameoverRetry) {
      el.btnGameoverRetry.addEventListener('click', function () { if (cb.onRetry) cb.onRetry(); });
    }
    if (el.btnGameoverSkills) {
      el.btnGameoverSkills.addEventListener('click', function () { UI.openSkillShop(); });
    }
    if (el.btnGameoverMenu) {
      el.btnGameoverMenu.addEventListener('click', function () { if (cb.onReturnMenu) cb.onReturnMenu(); });
    }

    // Gacha tabs & pull buttons
    if (el.tabBtnGacha) {
      el.tabBtnGacha.addEventListener('click', function () { setGachaTab('gacha'); });
    }
    if (el.tabBtnWardrobe) {
      el.tabBtnWardrobe.addEventListener('click', function () { setGachaTab('wardrobe'); });
    }
    if (el.btnPull1) {
      el.btnPull1.addEventListener('click', function () { handlePull(1); });
    }
    if (el.btnPull10) {
      el.btnPull10.addEventListener('click', function () { handlePull(10); });
    }
    if (el.btnRevealClose) {
      el.btnRevealClose.addEventListener('click', function () {
        el.modalReveal.classList.add('hidden');
      });
    }

    // Close modal buttons & backdrop click
    document.querySelectorAll('[data-close-modal="true"]').forEach(btn => {
      btn.addEventListener('click', function () {
        UI.closeModals();
      });
    });

    [el.modalGacha, el.modalSkills, el.modalReveal, el.modalConfirmReset, el.modalSettings].forEach(backdrop => {
      if (!backdrop) return;
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          backdrop.classList.add('hidden');
          pullLock = false;
          if (document.activeElement && typeof document.activeElement.blur === 'function') {
            document.activeElement.blur();
          }
        }
      });
    });

    // Escape closes top modal
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (el.modalReveal && !el.modalReveal.classList.contains('hidden')) {
          el.modalReveal.classList.add('hidden');
        } else if (el.modalSettings && !el.modalSettings.classList.contains('hidden')) {
          el.modalSettings.classList.add('hidden');
        } else if (el.modalConfirmReset && !el.modalConfirmReset.classList.contains('hidden')) {
          el.modalConfirmReset.classList.add('hidden');
        } else if ((el.modalGacha && !el.modalGacha.classList.contains('hidden')) || (el.modalSkills && !el.modalSkills.classList.contains('hidden'))) {
          UI.closeModals();
        }
      }
    });
  }

  const UI = {
    init: function (callbacks) {
      cb = callbacks || {};
      cacheElements();
      buildHudSkills();
      renderGachaRates();
      renderWardrobeFilters();
      bindEvents();
      UI.applySettings();
      UI.refreshMeta();
    },

    applySettings: function () {
      const s = Storage.getSettings
        ? Storage.getSettings()
        : { touchControlsMode: 'auto', touchButtonScale: 1.0, showFloorGuides: true };

      document.body.classList.toggle('touch-mode-on', s.touchControlsMode === 'on');
      document.body.classList.toggle('touch-mode-off', s.touchControlsMode === 'off');
      document.documentElement.style.setProperty('--touch-scale', String(s.touchButtonScale || 1.0));

      if (el.settingTouchMode) {
        el.settingTouchMode.querySelectorAll('.setting-pill').forEach(btn => {
          btn.classList.toggle('active', btn.getAttribute('data-mode') === s.touchControlsMode);
        });
      }
      if (el.settingTouchScale) {
        el.settingTouchScale.value = String(s.touchButtonScale || 1.0);
      }
      if (el.settingScaleValue) {
        el.settingScaleValue.textContent = Math.round((s.touchButtonScale || 1.0) * 100) + '%';
      }
      if (el.settingFloorGuides) {
        el.settingFloorGuides.classList.toggle('active', Boolean(s.showFloorGuides));
        el.settingFloorGuides.setAttribute('aria-pressed', s.showFloorGuides ? 'true' : 'false');
        const txt = el.settingFloorGuides.querySelector('.toggle-text');
        if (txt) txt.textContent = s.showFloorGuides ? 'Bật' : 'Tắt';
      }
    },

    openSettings: function () {
      if (!el.modalSettings) return;
      UI.applySettings();
      el.modalSettings.classList.remove('hidden');
    },

    showScreen: function (name) {
      // Blur focused buttons so Space / Enter never re-clicks a shop or menu button
      if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      // Clear any stuck touch input when switching screens
      if (name !== 'hud' && activeTouchDirs.size > 0) {
        activeTouchDirs.clear();
        if (el.btnTouchLeft) el.btnTouchLeft.classList.remove('pressed');
        if (el.btnTouchRight) el.btnTouchRight.classList.remove('pressed');
        emitTouchDir();
      }

      if (el.screenMenu) el.screenMenu.classList.toggle('active', name === 'menu');
      const showHud = name === 'hud' || name === 'paused' || name === 'victory' || name === 'gameover';
      if (el.screenHud) el.screenHud.classList.toggle('active', showHud);
      if (el.screenPaused) el.screenPaused.classList.toggle('active', name === 'paused');
      if (el.screenVictory) el.screenVictory.classList.toggle('active', name === 'victory');
      if (el.screenGameOver) el.screenGameOver.classList.toggle('active', name === 'gameover');

      if (name === 'menu') {
        if (el.slowmoVignette) el.slowmoVignette.classList.remove('active');
        if (el.phaseBanner) el.phaseBanner.classList.add('hidden');
        lastCombo = 0;
        UI.refreshMeta();
      } else if (name === 'hud') {
        syncHudSkillOwnership();
        renderMuteIcons();
      } else if (name !== 'hud' && el.slowmoVignette) {
        el.slowmoVignette.classList.remove('active');
      }
    },

    refreshMeta: function () {
      const selLevel = CONFIG.getLevel(Storage.getSelectedLevel());
      currentTier = isAnimeLevel(selLevel) ? 'anime' : 'chef';
      renderCurrencies();
      renderDifficultyPills();
      renderTierTabs();
      renderLevelCards();
      renderEquippedChip();
      renderMuteIcons();
      const mode = Storage.getLightingMode ? Storage.getLightingMode() : 'night';
      const isDay = mode === 'day';
      if (el.btnMenuLighting) {
        el.btnMenuLighting.classList.toggle('is-day', isDay);
        const icon = el.btnMenuLighting.querySelector('.lighting-icon');
        const label = el.btnMenuLighting.querySelector('.lighting-label');
        if (icon) icon.textContent = isDay ? '☀️' : '🌙';
        if (label) label.textContent = isDay ? 'Ngày' : 'Đêm';
      }
      if (el.btnHudLighting) {
        el.btnHudLighting.classList.toggle('is-day', isDay);
        const icon = el.btnHudLighting.querySelector('.lighting-icon');
        if (icon) icon.textContent = isDay ? '☀️' : '🌙';
      }
      syncHudSkillOwnership();

      if (el.modalGacha && !el.modalGacha.classList.contains('hidden')) {
        renderGachaPanel();
        if (currentGachaTab === 'wardrobe') {
          renderWardrobeGrid();
        }
      }
      if (el.modalSkills && !el.modalSkills.classList.contains('hidden')) {
        renderSkillsShop();
      }
    },

    updateHUD: function (state) {
      if (!state) return;

      // Integrity
      const integrity = Math.max(0, Math.min(100, Math.round(Number(state.integrity) || 0)));
      if (el.hudIntegrityText) {
        el.hudIntegrityText.textContent = integrity + '%';
        el.hudIntegrityText.classList.toggle('warn', integrity > 30 && integrity <= 60);
        el.hudIntegrityText.classList.toggle('danger', integrity <= 30);
      }
      if (el.hudIntegrityFill) {
        el.hudIntegrityFill.style.width = integrity + '%';
        el.hudIntegrityFill.classList.toggle('warn', integrity > 30 && integrity <= 60);
        el.hudIntegrityFill.classList.toggle('danger', integrity <= 30);
      }

      // Shield charges
      const shieldCharges = Math.max(0, Math.floor(Number(state.shieldCharges) || 0));
      if (el.hudShieldRow && el.hudShieldCharges) {
        el.hudShieldRow.classList.toggle('hidden', shieldCharges <= 0);
        el.hudShieldCharges.textContent = String(shieldCharges);
      }

      // Progress & remaining time
      if (state.levelName && el.hudLevelName) {
        el.hudLevelName.textContent = state.levelName;
      }
      const duration = Math.max(1, Number(state.duration) || 1);
      const elapsed = Math.max(0, Math.min(duration, Number(state.elapsed) || 0));
      const remaining = Math.max(0, duration - elapsed);

      if (el.hudTimeLeft) {
        el.hudTimeLeft.textContent = formatTime(remaining);
        el.hudTimeLeft.classList.toggle('urgent', remaining <= 10 && remaining > 0);
      }
      if (el.hudProgressFill) {
        el.hudProgressFill.style.width = Math.min(100, (elapsed / duration) * 100) + '%';
      }

      // Combo badge
      const combo = Math.max(0, Math.floor(Number(state.combo) || 0));
      if (el.hudCombo && el.hudComboValue) {
        if (combo >= 2) {
          el.hudCombo.classList.remove('hidden');
          el.hudComboValue.textContent = 'x' + combo;
          if (combo > lastCombo) {
            el.hudCombo.classList.remove('pop');
            void el.hudCombo.offsetWidth;
            el.hudCombo.classList.add('pop');
          }
        } else {
          el.hudCombo.classList.add('hidden');
        }
        lastCombo = combo;
      }

      // Time slow vignette
      if (el.slowmoVignette) {
        el.slowmoVignette.classList.toggle('active', Boolean(state.timeSlowActive));
      }

      // Skills bar (supports array or id-keyed object map)
      if (state.skills) {
        const getSkillInfo = function (id) {
          if (Array.isArray(state.skills)) {
            return state.skills.find(s => s && s.id === id) || null;
          }
          return state.skills[id] || null;
        };

        CONFIG.SKILLS.forEach(skill => {
          const node = hudSkillNodes[skill.id];
          if (!node) return;
          const info = getSkillInfo(skill.id);
          const lv = info && info.level !== undefined ? Number(info.level) : Storage.getSkillLevel(skill.id);

          if (lv <= 0) {
            node.btn.classList.add('locked');
            node.btn.classList.remove('ready', 'on-cooldown', 'active-skill');
            node.lock.classList.remove('hidden');
            node.lv.textContent = 'Khóa';
            return;
          }

          node.btn.classList.remove('locked');
          node.lock.classList.add('hidden');
          node.lv.textContent = 'C' + lv;

          const cdLeft = Math.max(0, Number(info ? (info.cooldownLeft !== undefined ? info.cooldownLeft : info.cooldown) : 0) || 0);
          const cdMax = Math.max(0.1, Number(info ? (info.cooldownMax !== undefined ? info.cooldownMax : info.maxCooldown) : 1) || 1);
          const isActive = Boolean(info && info.active);

          node.btn.classList.toggle('active-skill', isActive);
          if (cdLeft > 0.05) {
            node.btn.classList.add('on-cooldown');
            node.btn.classList.remove('ready');
            node.cdText.textContent = cdLeft >= 10 ? Math.ceil(cdLeft) : cdLeft.toFixed(1);
            node.cdFill.style.height = Math.min(100, (cdLeft / cdMax) * 100) + '%';
          } else {
            node.btn.classList.remove('on-cooldown');
            node.btn.classList.add('ready');
            node.cdText.textContent = '';
            node.cdFill.style.height = '0%';
          }
        });
      }
    },

    showPhaseBanner: function (text, isStorm) {
      if (!el.phaseBanner || !el.phaseBannerText) return;
      if (phaseTimer) {
        window.clearTimeout(phaseTimer);
        phaseTimer = null;
      }
      el.phaseBannerText.textContent = text;
      el.phaseBanner.classList.toggle('storm', Boolean(isStorm));
      el.phaseBanner.classList.remove('hidden');

      // Restart animation cleanly
      const inner = el.phaseBanner.querySelector('.phase-banner-inner');
      if (inner) {
        inner.style.animation = 'none';
        void inner.offsetWidth;
        inner.style.animation = '';
      }

      phaseTimer = window.setTimeout(function () {
        el.phaseBanner.classList.add('hidden');
      }, isStorm ? 2900 : 2300);
    },

    showVictory: function (data) {
      const info = data || {};
      const level = typeof info.level === 'number' ? CONFIG.getLevel(info.level) : (info.level || CONFIG.getLevel(1));
      const diff = typeof info.difficulty === 'string' ? CONFIG.getDifficulty(info.difficulty) : (info.difficulty || CONFIG.getDifficulty('normal'));
      const stars = Math.max(1, Math.min(3, Math.floor(Number(info.stars) || 1)));
      const integrityPct = Math.max(0, Math.min(100, Math.round(Number(info.integrityPct) || 0)));

      if (el.victoryLevelLabel) {
        el.victoryLevelLabel.textContent = 'Màn ' + level.id + ': ' + level.name + ' • ' + diff.name;
      }
      if (el.victoryStars) {
        el.victoryStars.querySelectorAll('.star-slot').forEach(node => {
          const n = Number(node.getAttribute('data-star'));
          node.classList.remove('earned');
          void node.offsetWidth;
          if (n <= stars) node.classList.add('earned');
        });
      }
      if (el.victoryIntegrity) el.victoryIntegrity.textContent = integrityPct + '%';
      if (el.victoryBaseCoins) el.victoryBaseCoins.textContent = '+' + formatNumber(info.baseCoins || 0) + ' 🪙';
      if (el.victoryBonusCoins) el.victoryBonusCoins.textContent = '+' + formatNumber(info.bonusCoins || 0) + ' 🪙';
      if (el.victoryTotalCoins) el.victoryTotalCoins.textContent = '+' + formatNumber(info.coinsEarned || 0);
      if (el.victoryTickets) el.victoryTickets.textContent = '+' + formatNumber(info.ticketsEarned || 0);

      const hasNext = info.hasNext !== undefined ? Boolean(info.hasNext) : CONFIG.LEVELS.some(l => l.id === level.id + 1);
      lastVictoryNextId = hasNext ? level.id + 1 : null;
      if (el.btnVictoryNext) {
        el.btnVictoryNext.textContent = hasNext ? ('➡ Màn tiếp theo (Màn ' + (level.id + 1) + ')') : ('↺ Chơi lại Màn ' + level.id);
      }

      UI.refreshMeta();
      UI.showScreen('victory');
    },

    showGameOver: function (data) {
      const info = data || {};
      const level = typeof info.level === 'number' ? CONFIG.getLevel(info.level) : (info.level || CONFIG.getLevel(1));
      const duration = Math.max(1, Number(info.duration || level.duration) || 45);
      const elapsed = Math.max(0, Math.min(duration, Number(info.elapsed) || 0));

      if (el.gameoverLevelLabel) {
        el.gameoverLevelLabel.textContent = 'Màn ' + level.id + ' • ' + level.name;
      }
      if (el.gameoverSurvived) el.gameoverSurvived.textContent = formatTime(elapsed);
      if (el.gameoverDuration) el.gameoverDuration.textContent = '/ ' + formatTime(duration);
      if (el.gameoverProgressFill) {
        el.gameoverProgressFill.style.width = Math.min(100, (elapsed / duration) * 100) + '%';
      }

      UI.refreshMeta();
      UI.showScreen('gameover');
    },

    openGachaShop: function (defaultTab) {
      if (!el.modalGacha) return;
      if (el.modalSkills) el.modalSkills.classList.add('hidden');
      el.modalGacha.classList.remove('hidden');
      renderCurrencies();
      setGachaTab(defaultTab === 'wardrobe' ? 'wardrobe' : 'gacha');
    },

    openSkillShop: function () {
      if (!el.modalSkills) return;
      if (el.modalGacha) el.modalGacha.classList.add('hidden');
      renderCurrencies();
      renderSkillsShop();
      el.modalSkills.classList.remove('hidden');
    },

    closeModals: function () {
      if (revealTimer) {
        window.clearTimeout(revealTimer);
        revealTimer = null;
      }
      pullLock = false;
      [el.modalGacha, el.modalSkills, el.modalReveal, el.modalConfirmReset, el.modalSettings].forEach(m => {
        if (m) m.classList.add('hidden');
      });
      if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      UI.refreshMeta();
    },

    toast: function (message, type) {
      if (!el.toastContainer) return;
      const node = document.createElement('div');
      node.className = 'toast' + (type ? ' ' + type : '');
      node.textContent = message;
      el.toastContainer.appendChild(node);

      window.setTimeout(function () {
        node.classList.add('out');
        window.setTimeout(function () {
          if (node.parentNode) node.parentNode.removeChild(node);
        }, 260);
      }, 2500);
    },

    flashScreen: function (colorClass) {
      if (!el.screenFlash) return;
      const cls = colorClass || 'hit';
      el.screenFlash.className = 'fx-overlay screen-flash ' + cls;
      if (flashTimer) {
        window.clearTimeout(flashTimer);
      }
      flashTimer = window.setTimeout(function () {
        el.screenFlash.className = 'fx-overlay screen-flash';
      }, 220);
    }
  };

  window.TofuGame.UI = UI;
})();
