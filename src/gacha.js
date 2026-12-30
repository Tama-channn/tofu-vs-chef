(function () {
  window.TofuGame = window.TofuGame || {};
  const CONFIG = window.TofuGame.CONFIG;
  const Storage = window.TofuGame.Storage;

  function rollRarity(data) {
    // Hard pity checks
    if (data.pityLegendary >= CONFIG.GACHA_PITY_LEGENDARY) {
      return 'legendary';
    }

    const r = Math.random();
    const legRate = CONFIG.GACHA_RATES.legendary;
    const epicRate = CONFIG.GACHA_RATES.epic;
    const rareRate = CONFIG.GACHA_RATES.rare;

    // Guaranteed Epic+ pity on 10th pull without Epic/Legendary
    if (data.pityEpic >= CONFIG.GACHA_PITY_EPIC) {
      if (r < legRate) return 'legendary';
      return 'epic';
    }

    if (r < legRate) return 'legendary';
    if (r < legRate + epicRate) return 'epic';
    if (r < legRate + epicRate + rareRate) return 'rare';
    return 'common';
  }

  function pickRandomSkin(rarity) {
    let pool = CONFIG.SKINS.filter(s => s.rarity === rarity);
    if (!pool.length) {
      pool = CONFIG.SKINS;
    }
    const idx = Math.floor(Math.random() * pool.length);
    return pool[idx];
  }

  const Gacha = {
    getCostBreakdown: function (count) {
      const pullCount = Number(count) === 10 ? 10 : 1;
      const availableTickets = Storage.getTickets();
      const availableCoins = Storage.getCoins();

      const ticketsUsed = Math.min(availableTickets, pullCount);
      const remaining = pullCount - ticketsUsed;

      let coinsUsed = 0;
      if (remaining > 0) {
        if (pullCount === 10 && ticketsUsed === 0) {
          coinsUsed = CONFIG.GACHA_COST_TEN;
        } else {
          coinsUsed = remaining * CONFIG.GACHA_COST_SINGLE;
        }
      }

      return {
        ticketsUsed: ticketsUsed,
        coinsUsed: coinsUsed,
        canAfford: availableCoins >= coinsUsed
      };
    },

    getPityStatus: function () {
      const data = Storage.getData();
      return {
        pityEpic: data.pityEpic || 0,
        pityLegendary: data.pityLegendary || 0,
        epicMax: CONFIG.GACHA_PITY_EPIC,
        legendaryMax: CONFIG.GACHA_PITY_LEGENDARY,
        totalPulls: data.totalPulls || 0
      };
    },

    pull: function (count) {
      const pullCount = Number(count);
      if (pullCount !== 1 && pullCount !== 10) {
        return {
          ok: false,
          error: 'Số lượt quay không hợp lệ (chỉ hỗ trợ 1 hoặc 10).',
          results: [],
          totalRefund: 0,
          usedTickets: 0,
          usedCoins: 0
        };
      }

      const cost = Gacha.getCostBreakdown(pullCount);
      if (!cost.canAfford) {
        return {
          ok: false,
          error: 'Không đủ xu hoặc vé quay!',
          results: [],
          totalRefund: 0,
          usedTickets: 0,
          usedCoins: 0
        };
      }

      if (cost.ticketsUsed > 0 && !Storage.spendTickets(cost.ticketsUsed)) {
        return {
          ok: false,
          error: 'Không thể trừ vé quay.',
          results: [],
          totalRefund: 0,
          usedTickets: 0,
          usedCoins: 0
        };
      }

      if (cost.coinsUsed > 0 && !Storage.spendCoins(cost.coinsUsed)) {
        // Refund tickets if coin deduction somehow failed
        if (cost.ticketsUsed > 0) Storage.addTickets(cost.ticketsUsed);
        return {
          ok: false,
          error: 'Không thể trừ xu quay.',
          results: [],
          totalRefund: 0,
          usedTickets: 0,
          usedCoins: 0
        };
      }

      const data = Storage.getData();
      const results = [];
      let totalRefund = 0;

      for (let i = 0; i < pullCount; i++) {
        data.totalPulls = (data.totalPulls || 0) + 1;
        data.pityEpic = (data.pityEpic || 0) + 1;
        data.pityLegendary = (data.pityLegendary || 0) + 1;

        const rarity = rollRarity(data);

        if (rarity === 'legendary') {
          data.pityLegendary = 0;
          data.pityEpic = 0;
        } else if (rarity === 'epic') {
          data.pityEpic = 0;
        }

        const skin = pickRandomSkin(rarity);
        const isNew = Storage.unlockSkin(skin.id);
        let refundCoins = 0;

        if (!isNew) {
          refundCoins = CONFIG.GACHA_DUPLICATE_REFUND[skin.rarity] || 0;
          totalRefund += refundCoins;
        }

        results.push({
          skin: skin,
          isNew: isNew,
          refundCoins: refundCoins
        });
      }

      if (totalRefund > 0) {
        Storage.addCoins(totalRefund);
      }

      Storage.save();

      return {
        ok: true,
        error: null,
        results: results,
        totalRefund: totalRefund,
        usedTickets: cost.ticketsUsed,
        usedCoins: cost.coinsUsed
      };
    }
  };

  window.TofuGame.Gacha = Gacha;
})();
