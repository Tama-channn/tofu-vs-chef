(function () {
  window.TofuGame = window.TofuGame || {};

  const CONFIG = {
    // Board & arena dimensions
    BOARD_WIDTH: 6,
    BOARD_LENGTH: 14,
    BOARD_THICKNESS: 0.4,
    PLAYER_Z: 4.2,
    CHEF_Z: -4.8,
    PLAYER_HALF_W: 0.42,
    PLAYER_MAX_X: 2.45,
    PLAYER_SPEED: 7.4,
    PLAYER_JUMP_VEL: 6.2,
    GRAVITY: 18.0,

    // Storage key & initial player resources
    STORAGE_KEY: 'tofu_vs_chef_save_v1',
    START_COINS: 250,
    START_TICKETS: 2,

    // Gacha rules
    GACHA_COST_SINGLE: 100,
    GACHA_COST_TEN: 900,
    GACHA_RATES: {
      common: 0.55,
      rare: 0.30,
      epic: 0.12,
      legendary: 0.03
    },
    GACHA_DUPLICATE_REFUND: {
      common: 30,
      rare: 80,
      epic: 200,
      legendary: 500
    },
    GACHA_PITY_EPIC: 10,
    GACHA_PITY_LEGENDARY: 40,

    RARITY_META: {
      common: { label: 'Thường', color: '#78909c', bg: '#eceff1', glow: 'rgba(120,144,156,0.45)' },
      rare: { label: 'Hiếm', color: '#1e88e5', bg: '#e3f2fd', glow: 'rgba(30,136,229,0.55)' },
      epic: { label: 'Sử Thi', color: '#8e24aa', bg: '#f3e5f5', glow: 'rgba(142,36,170,0.6)' },
      legendary: { label: 'Huyền Thoại', color: '#f59e0b', bg: '#fff8e1', glow: 'rgba(245,158,11,0.75)' }
    },

    // 3 Difficulty modes
    DIFFICULTIES: [
      {
        id: 'easy',
        name: 'Dễ',
        desc: 'Tốc độ chậm hơn, cảnh báo dài hơn',
        speedMult: 0.8,
        telegraphMult: 1.25,
        rewardMult: 0.8,
        damageMult: 0.78,
        color: '#2e7d32'
      },
      {
        id: 'normal',
        name: 'Thường',
        desc: 'Trải nghiệm chuẩn như video',
        speedMult: 1.0,
        telegraphMult: 1.0,
        rewardMult: 1.0,
        damageMult: 1.0,
        color: '#d97706'
      },
      {
        id: 'master',
        name: 'Bậc Thầy',
        desc: 'Chém dồn dập, thưởng cực lớn',
        speedMult: 1.3,
        telegraphMult: 0.78,
        rewardMult: 1.6,
        damageMult: 1.2,
        color: '#dc2626'
      }
    ],

    // Boss Metadata (Sushi Chef + 5 Iconic Anime Swordsmen)
    BOSSES: {
      chef: {
        id: 'chef',
        name: 'Bếp Trưởng Mahoraga',
        anime: 'Quán Sushi Hinoki',
        badgeColor: '#d97706',
        icon: '👨‍🍳'
      },
      tanjiro: {
        id: 'tanjiro',
        name: 'Kamado Tanjiro',
        anime: 'Kimetsu no Yaiba',
        badgeColor: '#1d8a5e',
        icon: '🌊'
      },
      giyu: {
        id: 'giyu',
        name: 'Tomioka Giyu (Thủy Trụ)',
        anime: 'Kimetsu no Yaiba',
        badgeColor: '#0284c7',
        icon: '💧'
      },
      zenitsu: {
        id: 'zenitsu',
        name: 'Agatsuma Zenitsu',
        anime: 'Kimetsu no Yaiba',
        badgeColor: '#eab308',
        icon: '⚡'
      },
      zoro: {
        id: 'zoro',
        name: 'Roronoa Zoro',
        anime: 'One Piece',
        badgeColor: '#16a34a',
        icon: '⚔️'
      },
      sukuna: {
        id: 'sukuna',
        name: 'Ryomen Sukuna',
        anime: 'Jujutsu Kaisen',
        badgeColor: '#dc2626',
        icon: '⛩️'
      }
    },

    // 5 Bright Kitchen Levels + 5 Anime Boss Tower Floors
    LEVELS: [
      {
        id: 1,
        bossId: 'chef',
        name: 'Quầy Đậu Hũ Sáng Sớm',
        subtitle: 'Nắng sớm ấm áp • Dao đơn',
        duration: 45,
        rewardCoins: 120,
        rewardTickets: 1,
        dualWieldAt: null,
        stormAt: null,
        baseInterval: 1.65,
        minInterval: 1.05,
        attacks: ['vertical', 'diagonal', 'horizontal_high', 'horizontal_low'],
        theme: {
          sky: 0xfff5e4,
          fog: 0xfae8cd,
          wallColor: 0xf4e3c8,
          woodColor: 0xe3ba84,
          woodDark: 0xb98952,
          counterColor: 0xd9a86c,
          ambientColor: 0xfff8eb,
          ambientIntensity: 0.92,
          sunColor: 0xfff2d6,
          sunIntensity: 1.08,
          accentColor: 0xffd08a,
          lanternColor: 0xffb74d,
          shojiTint: 0xfff9ec,
          shelfColor: 0xa67c52
        },
        phases: [
          { at: 0, text: 'Bắt đầu! Né những đường chém sáng!' },
          { at: 20, text: 'Nhát chém nhanh hơn!' },
          { at: 35, text: 'Cố lên! Sắp xong rồi!' }
        ]
      },
      {
        id: 2,
        bossId: 'chef',
        name: 'Quầy Sushi Gỗ Hinoki',
        subtitle: 'Chuẩn quầy video • Chém chữ X',
        duration: 55,
        rewardCoins: 200,
        rewardTickets: 1,
        dualWieldAt: null,
        stormAt: null,
        baseInterval: 1.5,
        minInterval: 0.92,
        attacks: ['vertical', 'diagonal', 'xcross', 'horizontal_high', 'horizontal_low', 'sweeper_arc'],
        theme: {
          sky: 0xfcefdc,
          fog: 0xf6dfc2,
          wallColor: 0xeed9bc,
          woodColor: 0xdfa96d,
          woodDark: 0xa97442,
          counterColor: 0xd49a5d,
          ambientColor: 0xfff4e0,
          ambientIntensity: 0.88,
          sunColor: 0xffe9c2,
          sunIntensity: 1.12,
          accentColor: 0xffb766,
          lanternColor: 0xff8a65,
          shojiTint: 0xfff5e4,
          shelfColor: 0x8f6239
        },
        phases: [
          { at: 0, text: 'Quầy Hinoki! Quan sát ánh thép!' },
          { at: 18, text: 'Nhát chém chữ X xuất hiện!' },
          { at: 38, text: 'Nhát chém nhanh hơn!' }
        ]
      },
      {
        id: 3,
        bossId: 'chef',
        name: 'Izakaya Song Đao',
        subtitle: 'Đèn lồng rực rỡ • Rút dao thứ 2 & Lưới cắt',
        duration: 65,
        rewardCoins: 300,
        rewardTickets: 2,
        dualWieldAt: 16,
        stormAt: null,
        baseInterval: 1.42,
        minInterval: 0.85,
        attacks: ['vertical', 'diagonal', 'xcross', 'dual', 'dice_grid', 'horizontal_high', 'horizontal_low', 'sweeper_arc', 'scissor_pinch'],
        theme: {
          sky: 0xffe8d6,
          fog: 0xf9d8be,
          wallColor: 0xecccb0,
          woodColor: 0xd89f63,
          woodDark: 0x9c6638,
          counterColor: 0xc98c50,
          ambientColor: 0xffeede,
          ambientIntensity: 0.86,
          sunColor: 0xffd9b3,
          sunIntensity: 1.15,
          accentColor: 0xff9e68,
          lanternColor: 0xff7043,
          shojiTint: 0xfff0e0,
          shelfColor: 0x835531
        },
        phases: [
          { at: 0, text: 'Izakaya Song Đao!' },
          { at: 16, text: 'Rút dao thứ 2!' },
          { at: 32, text: 'Đừng để bị cắt hạt lựu!' },
          { at: 50, text: 'Song đao dồn dập!' }
        ]
      },
      {
        id: 4,
        bossId: 'chef',
        name: 'Omakase Sư Phụ',
        subtitle: 'Cửa shoji Kyoto • Nhát chém tàng hình',
        duration: 75,
        rewardCoins: 450,
        rewardTickets: 2,
        dualWieldAt: 10,
        stormAt: null,
        baseInterval: 1.32,
        minInterval: 0.78,
        attacks: ['vertical', 'diagonal', 'xcross', 'dual', 'dice_grid', 'invisible', 'horizontal_high', 'horizontal_low', 'sweeper_arc', 'scissor_pinch', 'meteor_chop'],
        theme: {
          sky: 0xf4f7f1,
          fog: 0xe8efe4,
          wallColor: 0xeef1e6,
          woodColor: 0xe6c89a,
          woodDark: 0xb08f60,
          counterColor: 0xdcb985,
          ambientColor: 0xfafff5,
          ambientIntensity: 0.94,
          sunColor: 0xfff7e6,
          sunIntensity: 1.15,
          accentColor: 0xc5e1a5,
          lanternColor: 0xffcc80,
          shojiTint: 0xfafff8,
          shelfColor: 0x8d7b65
        },
        phases: [
          { at: 0, text: 'Omakase Sư Phụ bắt đầu!' },
          { at: 10, text: 'Rút dao thứ 2!' },
          { at: 26, text: 'Nhát chém tàng hình! Nhìn lưỡi dao!' },
          { at: 50, text: 'Tốc độ Omakase cực đại!' }
        ]
      },
      {
        id: 5,
        bossId: 'chef',
        name: 'Bão Bếp Tối Thượng',
        subtitle: 'Chế độ Mahoraga • Cơn bão chém đỏ rực',
        duration: 85,
        rewardCoins: 700,
        rewardTickets: 3,
        dualWieldAt: 8,
        stormAt: 70,
        baseInterval: 1.24,
        minInterval: 0.68,
        attacks: ['vertical', 'diagonal', 'xcross', 'dual', 'dice_grid', 'invisible', 'horizontal_high', 'horizontal_low', 'sweeper_arc', 'scissor_pinch', 'meteor_chop'],
        theme: {
          sky: 0xffefd1,
          fog: 0xffdfb0,
          wallColor: 0xf3d7ad,
          woodColor: 0xe0aa63,
          woodDark: 0xa26b32,
          counterColor: 0xd89c52,
          ambientColor: 0xfff3d4,
          ambientIntensity: 0.92,
          sunColor: 0xffe09c,
          sunIntensity: 1.25,
          accentColor: 0xff8a65,
          lanternColor: 0xff5252,
          shojiTint: 0xfff3d6,
          shelfColor: 0x7e4f28
        },
        phases: [
          { at: 0, text: 'Đậu Hũ vs Bếp Trưởng Mahoraga!' },
          { at: 8, text: 'Rút dao thứ 2!' },
          { at: 24, text: 'Đừng để bị cắt hạt lựu!' },
          { at: 44, text: 'Nhát chém tàng hình! Nhìn lưỡi dao!' },
          { at: 70, text: 'Bão Bếp Tối Thượng!' }
        ]
      },
      {
        id: 6,
        bossId: 'tanjiro',
        tier: 'anime',
        unlockedByDefault: true,
        name: 'Tầng 6: Kamado Tanjiro',
        subtitle: 'Hơi Thở Của Nước & Hỏa Thần Thần Lạc',
        duration: 60,
        rewardCoins: 420,
        rewardTickets: 2,
        dualWieldAt: null,
        stormAt: 48,
        baseInterval: 1.42,
        minInterval: 0.85,
        attacks: ['vertical', 'diagonal', 'horizontal_low', 'water_wheel', 'hinokami_dance'],
        theme: {
          sky: 0xe6f4ef,
          fog: 0xd3ebe2,
          wallColor: 0xdcece5,
          woodColor: 0xcfa978,
          woodDark: 0x6f573d,
          counterColor: 0xb58d5e,
          ambientColor: 0xf0fff8,
          ambientIntensity: 0.9,
          sunColor: 0xfff3d6,
          sunIntensity: 1.12,
          accentColor: 0x38bdf8,
          lanternColor: 0xf97316,
          shojiTint: 0xeefcf5,
          shelfColor: 0x5c4734
        },
        phases: [
          { at: 0, text: '🌊 Hơi Thở Của Nước: Nhị Thức — Thủy Xa!' },
          { at: 22, text: '🔥 Hỏa Thần Thần Lạc — Viên Vũ!' },
          { at: 48, text: '🔥 HẮC ĐAO HÓA ĐỎ — FRENZY!' }
        ]
      },
      {
        id: 7,
        bossId: 'giyu',
        tier: 'anime',
        name: 'Tầng 7: Thủy Trụ Tomioka Giyu',
        subtitle: 'Thập Nhất Thức: Lặng • Sinh Sinh Lưu Chuyển',
        duration: 65,
        rewardCoins: 520,
        rewardTickets: 2,
        dualWieldAt: null,
        stormAt: 53,
        baseInterval: 1.38,
        minInterval: 0.82,
        attacks: ['vertical', 'diagonal', 'horizontal_high', 'giyu_dead_calm', 'water_dragon'],
        theme: {
          sky: 0xe1f0fa,
          fog: 0xcbe3f5,
          wallColor: 0xd7e7f5,
          woodColor: 0xc7a882,
          woodDark: 0x596a7a,
          counterColor: 0xa89278,
          ambientColor: 0xebf7ff,
          ambientIntensity: 0.9,
          sunColor: 0xe6f4ff,
          sunIntensity: 1.1,
          accentColor: 0x0ea5e9,
          lanternColor: 0x38bdf8,
          shojiTint: 0xe8f5ff,
          shelfColor: 0x4c5d6e
        },
        phases: [
          { at: 0, text: '💧 Thủy Trụ Tomioka Giyu xuất chiến!' },
          { at: 20, text: '🌊 Thập Thức: Sinh Sinh Lưu Chuyển!' },
          { at: 38, text: '💧 Thập Nhất Thức: LẶNG!' },
          { at: 53, text: '🌊 CƠN SÓNG THỦY TRỤ — FRENZY!' }
        ]
      },
      {
        id: 8,
        bossId: 'zenitsu',
        tier: 'anime',
        name: 'Tầng 8: Agatsuma Zenitsu',
        subtitle: 'Lôi Chi Hô Hấp • Phích Lịch Nhất Thiểm',
        duration: 65,
        rewardCoins: 620,
        rewardTickets: 3,
        dualWieldAt: null,
        stormAt: 52,
        baseInterval: 1.34,
        minInterval: 0.78,
        attacks: ['diagonal', 'horizontal_low', 'thunderclap_flash', 'thunder_sixfold', 'sweeper_arc'],
        theme: {
          sky: 0xfff8dc,
          fog: 0xfdefb8,
          wallColor: 0xf5e8bc,
          woodColor: 0xd9a85d,
          woodDark: 0x9c6d24,
          counterColor: 0xc99648,
          ambientColor: 0xfffbeb,
          ambientIntensity: 0.92,
          sunColor: 0xfff099,
          sunIntensity: 1.16,
          accentColor: 0xfacc15,
          lanternColor: 0xf59e0b,
          shojiTint: 0xfffbe0,
          shelfColor: 0x82591e
        },
        phases: [
          { at: 0, text: '⚡ Lôi Chi Hô Hấp: Nhất Thức — Phích Lịch Nhất Thiểm!' },
          { at: 24, text: '⚡ LỤC LIÊN! Sấm chớp xé gió!' },
          { at: 52, text: '⚡ THẦN TỐC — BÃO LÔI FRENZY!' }
        ]
      },
      {
        id: 9,
        bossId: 'zoro',
        tier: 'anime',
        name: 'Tầng 9: Roronoa Zoro',
        subtitle: 'Tam Kiếm Phái • Quỷ Trảm & Phượng Hoàng',
        duration: 75,
        rewardCoins: 780,
        rewardTickets: 3,
        dualWieldAt: 8,
        stormAt: 62,
        baseInterval: 1.28,
        minInterval: 0.74,
        attacks: ['xcross', 'dual', 'horizontal_high', 'oni_giri', 'phoenix_cannon', 'scissor_pinch'],
        theme: {
          sky: 0xe6f5ea,
          fog: 0xcce8d5,
          wallColor: 0xd6e8da,
          woodColor: 0xc7a373,
          woodDark: 0x45634b,
          counterColor: 0xa88a62,
          ambientColor: 0xecfff2,
          ambientIntensity: 0.9,
          sunColor: 0xf4ffe6,
          sunIntensity: 1.12,
          accentColor: 0x22c55e,
          lanternColor: 0x9333ea,
          shojiTint: 0xe6ffef,
          shelfColor: 0x3b5240
        },
        phases: [
          { at: 0, text: '⚔️ Tam Kiếm Phái — Roronoa Zoro!' },
          { at: 22, text: '💚 Bách Bát Phiền Não Phượng!' },
          { at: 40, text: '💜 Quỷ Trảm — Haki Enma bùng nổ!' },
          { at: 62, text: '⚔️ ĐAI ĐEN & HAKI BÁ VƯƠNG — FRENZY!' }
        ]
      },
      {
        id: 10,
        bossId: 'sukuna',
        tier: 'anime',
        name: 'Tầng 10: Vua Lời Nguyền Sukuna',
        subtitle: 'Giải • Bát • Phục Ma Ngự Trù Tử',
        duration: 85,
        rewardCoins: 1000,
        rewardTickets: 4,
        dualWieldAt: 6,
        stormAt: 68,
        baseInterval: 1.2,
        minInterval: 0.66,
        attacks: ['dismantle', 'malevolent_shrine', 'dice_grid', 'horizontal_high', 'horizontal_low', 'meteor_chop'],
        theme: {
          sky: 0x2b1215,
          fog: 0x3b181c,
          wallColor: 0x401c20,
          woodColor: 0xb87368,
          woodDark: 0x3d1519,
          counterColor: 0x7d3a36,
          ambientColor: 0xffd0d4,
          ambientIntensity: 0.68,
          sunColor: 0xffb3ba,
          sunIntensity: 1.05,
          accentColor: 0xef4444,
          lanternColor: 0xdc2626,
          shojiTint: 0x78242b,
          shelfColor: 0x331215
        },
        phases: [
          { at: 0, text: '⛩️ Vua Lời Nguyền Ryomen Sukuna!' },
          { at: 20, text: '🩸 Giải (Dismantle)! Quan sát không gian bị xé rách!' },
          { at: 42, text: '⛩️ Lãnh Địa Triển Khai: Phục Ma Ngự Trù Tử!' },
          { at: 68, text: '🩸 MƯA TRẢM KÍCH ĐỎ RỰC — FRENZY!' }
        ]
      }
    ],

    // 14 Skins across 4 rarities
    SKINS: [
      // Common (4)
      {
        id: 'silken_tofu',
        name: 'Đậu Hũ Non',
        rarity: 'common',
        color: '#faf6ee',
        accentColor: '#e8dec8',
        style: 'tofu',
        desc: 'Miếng đậu hũ lụa trắng mịn truyền thống.'
      },
      {
        id: 'matcha_tofu',
        name: 'Đậu Hũ Matcha',
        rarity: 'common',
        color: '#8bc34a',
        accentColor: '#558b2f',
        style: 'matcha',
        desc: 'Thơm ngát hương trà xanh Uji Nhật Bản.'
      },
      {
        id: 'sesame_tofu',
        name: 'Đậu Hũ Mè Đen',
        rarity: 'common',
        color: '#5d6166',
        accentColor: '#2d3136',
        style: 'sesame',
        desc: 'Béo bùi với hạt mè đen rang thơm lừng.'
      },
      {
        id: 'tamago_block',
        name: 'Trứng Cuộn Tamago',
        rarity: 'common',
        color: '#ffd54f',
        accentColor: '#f59e0b',
        style: 'tamago',
        desc: 'Lớp trứng vàng óng ngọt dịu đai rong biển.'
      },
      // Rare (4)
      {
        id: 'salmon_nigiri',
        name: 'Nigiri Cá Hồi',
        rarity: 'rare',
        color: '#ff7043',
        accentColor: '#fff8ee',
        style: 'nigiri_salmon',
        desc: 'Cơm giấm trắng phủ lát cá hồi béo ngậy.'
      },
      {
        id: 'tuna_sashimi',
        name: 'Sashimi Cá Ngừ',
        rarity: 'rare',
        color: '#d8434e',
        accentColor: '#ff9aa2',
        style: 'nigiri_tuna',
        desc: 'Lát cá ngừ Maguro đỏ tươi thượng hạng.'
      },
      {
        id: 'agedashi_tofu',
        name: 'Đậu Hũ Agedashi',
        rarity: 'rare',
        color: '#d79e54',
        accentColor: '#a86f2c',
        style: 'agedashi',
        desc: 'Chiên giòn vàng rụm, rắc hành lá tươi.'
      },
      {
        id: 'sakura_mochi',
        name: 'Mochi Hoa Anh Đào',
        rarity: 'rare',
        color: '#f8a5c2',
        accentColor: '#558b2f',
        style: 'sakura',
        desc: 'Bánh mochi hồng phấn gói lá anh đào xanh.'
      },
      // Epic (3)
      {
        id: 'golden_wagyu',
        name: 'Bò Wagyu A5',
        rarity: 'epic',
        color: '#9e2a2b',
        accentColor: '#f5d0d0',
        style: 'wagyu',
        desc: 'Vân mỡ cẩm thạch đỉnh cao, viền ánh kim.'
      },
      {
        id: 'jade_dragon',
        name: 'Ngọc Bích Thanh Long',
        rarity: 'epic',
        color: '#26a69a',
        accentColor: '#b2dfdb',
        style: 'jade',
        desc: 'Khối đậu hũ ngọc bích tỏa ánh hào quang.'
      },
      {
        id: 'cyber_neon',
        name: 'Tofu Cyber Neon',
        rarity: 'epic',
        color: '#1e1b4b',
        accentColor: '#22d3ee',
        style: 'cyber',
        desc: 'Phong cách tương lai với viền neon rực sáng.'
      },
      // Legendary (3)
      {
        id: 'diamond_crystal',
        name: 'Kim Cương Bất Hoại',
        rarity: 'legendary',
        color: '#b3e5fc',
        accentColor: '#e1f5fe',
        style: 'diamond',
        desc: 'Trong suốt lấp lánh như pha lê kim cương.'
      },
      {
        id: 'mahoraga_wheel',
        name: 'Đậu Hũ Mahoraga',
        rarity: 'legendary',
        color: '#fff8eb',
        accentColor: '#f59e0b',
        style: 'mahoraga',
        desc: 'Mang Pháp Luân Vàng xoay lơ lửng trên đỉnh!'
      },
      {
        id: 'royal_gold_leaf',
        name: 'Đậu Hũ Dát Vàng',
        rarity: 'legendary',
        color: '#fbbf24',
        accentColor: '#fef08a',
        style: 'gold_leaf',
        desc: 'Phủ lá vàng 24K hoàng gia lấp lánh chói lòa.'
      }
    ],

    // 4 Active Skills
    SKILLS: [
      {
        id: 'time_slow',
        key: 'Q',
        name: 'Làm Chậm Thời Gian',
        shortName: 'Chậm TG',
        icon: '⏳',
        color: '#2563eb',
        desc: 'Làm chậm mọi nhát chém còn 38% tốc độ.',
        unlockCost: 150,
        upgradeCosts: [200, 350, 550, 800],
        maxLevel: 5,
        baseDuration: 3.5,
        durationPerLv: 0.5,
        baseCooldown: 14,
        cooldownPerLv: -1.2,
        slowFactor: 0.38
      },
      {
        id: 'teleport',
        key: 'E',
        name: 'Dịch Chuyển Tức Thời',
        shortName: 'Dịch Chuyển',
        icon: '⚡',
        color: '#7c3aed',
        desc: 'Lướt ngay tới vị trí an toàn nhất + miễn nhiễm 0.45s.',
        unlockCost: 200,
        upgradeCosts: [250, 400, 600, 850],
        maxLevel: 5,
        baseDuration: 0.45,
        durationPerLv: 0.08,
        baseCooldown: 10,
        cooldownPerLv: -1.0
      },
      {
        id: 'iron_shield',
        key: 'R',
        name: 'Khiên Đậu Hũ Thép',
        shortName: 'Khiên Thép',
        icon: '🛡️',
        color: '#0891b2',
        desc: 'Chặn đứng nhát chém tiếp theo (2 nhát từ Cấp 4+).',
        unlockCost: 250,
        upgradeCosts: [300, 450, 650, 900],
        maxLevel: 5,
        baseDuration: 6.0,
        durationPerLv: 1.0,
        baseCooldown: 16,
        cooldownPerLv: -1.2
      },
      {
        id: 'tofu_regen',
        key: 'F',
        name: 'Hồi Phục Đậu Hũ',
        shortName: 'Hồi Phục',
        icon: '💚',
        color: '#16a34a',
        desc: 'Khôi phục ngay độ nguyên vẹn của miếng đậu hũ.',
        unlockCost: 300,
        upgradeCosts: [350, 500, 700, 950],
        maxLevel: 5,
        baseHeal: 22,
        healPerLv: 5,
        baseCooldown: 20,
        cooldownPerLv: -1.5
      }
    ]
  };

  // Helpers
  CONFIG.getLevel = function (id) {
    return CONFIG.LEVELS.find(l => l.id === id) || CONFIG.LEVELS[0];
  };
  CONFIG.getBoss = function (bossId) {
    return (CONFIG.BOSSES && CONFIG.BOSSES[bossId]) || CONFIG.BOSSES.chef;
  };
  CONFIG.getDifficulty = function (id) {
    return CONFIG.DIFFICULTIES.find(d => d.id === id) || CONFIG.DIFFICULTIES[1];
  };
  CONFIG.getSkin = function (id) {
    return CONFIG.SKINS.find(s => s.id === id) || CONFIG.SKINS[0];
  };
  CONFIG.getSkill = function (id) {
    return CONFIG.SKILLS.find(s => s.id === id) || CONFIG.SKILLS[0];
  };
  CONFIG.getSkillStats = function (skillId, level) {
    const s = CONFIG.getSkill(skillId);
    const lv = Math.max(1, Math.min(s.maxLevel, level || 1));
    const idx = lv - 1;
    const stats = {
      level: lv,
      cooldown: Math.max(3.5, Number((s.baseCooldown + s.cooldownPerLv * idx).toFixed(1)))
    };
    if (s.baseDuration !== undefined) {
      stats.duration = Number((s.baseDuration + (s.durationPerLv || 0) * idx).toFixed(2));
    }
    if (s.id === 'iron_shield') {
      stats.charges = lv >= 4 ? 2 : 1;
    }
    if (s.id === 'tofu_regen') {
      stats.heal = s.baseHeal + s.healPerLv * idx;
    }
    if (s.id === 'time_slow') {
      stats.slowFactor = s.slowFactor;
    }
    return stats;
  };

  window.TofuGame.CONFIG = CONFIG;
})();
