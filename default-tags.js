// 確定版・初期タグ一覧（AI有りVER / AI無しVER 共通）
window.DEFAULT_TAG_CATEGORIES = [
  {
    id: "eval",
    name: "評価・優先度",
    color: "#d97706",
    tags: [
      { id: "t_star1", name: "★1", color: "#f59e0b" },
      { id: "t_star2", name: "★2", color: "#f59e0b" },
      { id: "t_star3", name: "★3", color: "#d97706" },
      { id: "t_star4", name: "★4", color: "#b45309" },
      { id: "t_star5", name: "★5", color: "#92400e" },
      { id: "t_p1", name: "1点", color: "#64748b" },
      { id: "t_p2", name: "2点", color: "#64748b" },
      { id: "t_p3", name: "3点", color: "#475569" },
      { id: "t_p4", name: "4点", color: "#475569" },
      { id: "t_p5", name: "5点", color: "#3b82f6" },
      { id: "t_p6", name: "6点", color: "#2563eb" },
      { id: "t_p7", name: "7点", color: "#10b981" },
      { id: "t_p8", name: "8点", color: "#059669" },
      { id: "t_p9", name: "9点", color: "#e11d48" },
      { id: "t_p10", name: "10点", color: "#be123c" },
      { id: "t_hold", name: "🗑️没案・保留", color: "#6b7280" },
      { id: "t_check", name: "🔍要検証", color: "#0284c7" },
      { id: "t_unsorted", name: "📂未整理", color: "#64748b" }
    ]
  },
  {
    id: "game",
    name: "ゲーム制作・システム",
    color: "#2563eb",
    tags: [
      { id: "t_gamedev", name: "🎮ゲーム制作", color: "#2563eb" },
      { id: "t_minerpg", name: "💣マインRPG", color: "#1d4ed8" },
      { id: "t_spec", name: "📋仕様", color: "#0284c7" },
      { id: "t_minesweeper", name: "🚩マインスイーパー関連", color: "#0369a1" },
      { id: "t_cmdbattle", name: "🗡️コマンド戦闘", color: "#4f46e5" },
      { id: "t_trap", name: "🪤罠", color: "#6d28d9" },
      { id: "t_event", name: "🎪イベント", color: "#0891b2" },
      { id: "t_subevent", name: "📜サブイベント", color: "#0e7490" },
      { id: "t_mapgimmick", name: "🧩マップギミック", color: "#0d9488" },
      { id: "t_nojiru", name: "⚡脳汁", color: "#eab308" },
      { id: "t_skill", name: "💥技・スキル", color: "#ea580c" },
      { id: "t_ability", name: "🌀特殊能力", color: "#7c3aed" },
      { id: "t_magic", name: "🪄魔法", color: "#9333ea" },
      { id: "t_phys", name: "💪物理", color: "#dc2626" },
      { id: "t_uiux", name: "🖥️UI・UX", color: "#3b82f6" },
      { id: "t_balance", name: "⚖️バランス調整", color: "#475569" },
      { id: "t_diff", name: "🎚️難易度設計", color: "#64748b" },
      { id: "t_tut", name: "📖チュートリアル", color: "#0284c7" },
      { id: "t_growth", name: "📈成長・育成", color: "#16a34a" },
      { id: "t_econ", name: "💰経済・アイテム", color: "#ca8a04" },
      { id: "t_yarikomi", name: "🏆やり込み要素", color: "#d97706" },
      { id: "t_endgame", name: "🔄周回・エンドコンテンツ", color: "#4f46e5" },
      { id: "t_minigame", name: "🕹️ミニゲーム", color: "#0891b2" }
    ]
  },
  {
    id: "story",
    name: "ストーリー・ノベル・展開",
    color: "#7c3aed",
    tags: [
      { id: "t_story", name: "📖ストーリー", color: "#7c3aed" },
      { id: "t_novel", name: "📚ノベル", color: "#6d28d9" },
      { id: "t_novelknow", name: "💡ノベル知識", color: "#8b5cf6" },
      { id: "t_writing", name: "✍️文章作成テクニック", color: "#5b21b6" },
      { id: "t_mislead", name: "🕵️ミスリード誘い", color: "#4338ca" },
      { id: "t_foreshadow", name: "🧵伏線を隠せる", color: "#3730a3" },
      { id: "t_trope", name: "📌定番", color: "#6366f1" },
      { id: "t_narou", name: "👑なろう系定番", color: "#a855f7" },
      { id: "t_sukatto", name: "😤スカッと展開", color: "#059669" },
      { id: "t_munakuso", name: "🤮胸糞な展開", color: "#4b5563" },
      { id: "t_plot", name: "🗺️プロット・構成", color: "#7c3aed" },
      { id: "t_hook", name: "🪝導入・引き", color: "#9333ea" },
      { id: "t_ending", name: "🎬オチ・結末", color: "#6d28d9" },
      { id: "t_flag", name: "🎯フラグ回収", color: "#4f46e5" },
      { id: "t_psych", name: "💭心理描写", color: "#8b5cf6" },
      { id: "t_title", name: "🏷️タイトル案", color: "#6366f1" }
    ]
  },
  {
    id: "char",
    name: "キャラクター・セリフ",
    color: "#e11d48",
    tags: [
      { id: "t_ally", name: "🛡️味方キャラ", color: "#2563eb" },
      { id: "t_enemy", name: "😈敵キャラ", color: "#dc2626" },
      { id: "t_boss", name: "💀ラスボス・大ボス敵キャラ", color: "#991b1b" },
      { id: "t_redeem", name: "🤝敵から味方になるキャラ", color: "#0d9488" },
      { id: "t_fall", name: "🌑悪落ち理由", color: "#374151" },
      { id: "t_coolline", name: "😎かっこいいセリフ", color: "#1d4ed8" },
      { id: "t_moveline", name: "🥹感動セリフ", color: "#db2777" },
      { id: "t_quote", name: "💬名言", color: "#d97706" },
      { id: "t_enemyline", name: "🗣️敵のセリフ", color: "#b91c1c" },
      { id: "t_heroine", name: "💖ヒロイン・相棒", color: "#ec4899" },
      { id: "t_mob", name: "👤モブキャラ", color: "#6b7280" },
      { id: "t_rel", name: "🔗人間関係・相関図", color: "#e11d48" }
    ]
  },
  {
    id: "genre",
    name: "ジャンル・世界観・要素",
    color: "#059669",
    tags: [
      { id: "t_moving", name: "😭感動", color: "#0284c7" },
      { id: "t_family", name: "👪家族・師弟愛", color: "#059669" },
      { id: "t_friend", name: "🤝友情", color: "#10b981" },
      { id: "t_hot", name: "🔥熱血", color: "#ea580c" },
      { id: "t_battle", name: "⚔️戦闘", color: "#dc2626" },
      { id: "t_strategy", name: "🧠戦略", color: "#4f46e5" },
      { id: "t_setting", name: "⚙️設定", color: "#475569" },
      { id: "t_fantasy", name: "🐉ファンタジー", color: "#7c3aed" },
      { id: "t_nation", name: "🏰国家", color: "#b45309" },
      { id: "t_school", name: "🏫学園", color: "#2563eb" },
      { id: "t_sports", name: "⚽スポーツ", color: "#16a34a" },
      { id: "t_food", name: "🍽️食事", color: "#d97706" },
      { id: "t_funny", name: "😆笑える", color: "#eab308" },
      { id: "t_romcom", name: "💘ラブコメ", color: "#ec4899" },
      { id: "t_butt", name: "🍑尻", color: "#f43f5e" },
      { id: "t_bald", name: "👴ハゲ", color: "#9ca3af" },
      { id: "t_world", name: "🌍世界観・歴史", color: "#0d9488" },
      { id: "t_aruaru", name: "🙋あるある", color: "#0891b2" },
      { id: "t_aru_stu", name: "🎒学生あるある", color: "#0284c7" },
      { id: "t_aru_elem", name: "🖍️小学生あるある", color: "#3b82f6" },
      { id: "t_aru_child", name: "🧸幼少期あるある", color: "#60a5fa" },
      { id: "t_aru_mid", name: "👔中年あるある", color: "#475569" },
      { id: "t_aru_comm", name: "😶コミュ障あるある", color: "#64748b" },
      { id: "t_aru_game", name: "🕹️ゲームあるある", color: "#4f46e5" },
      { id: "t_aru_soc", name: "🏢日常・社会あるある", color: "#0f766e" }
    ]
  },
  {
    id: "visual",
    name: "演出・ドット・CG・ツール",
    color: "#0891b2",
    tags: [
      { id: "t_dot", name: "👾ドット絵", color: "#0891b2" },
      { id: "t_dotanim", name: "🎞️ドット絵アニメ", color: "#0e7490" },
      { id: "t_effect", name: "✨演出", color: "#eab308" },
      { id: "t_cool", name: "😎かっこいい", color: "#1d4ed8" },
      { id: "t_cheap", name: "🪙安上がり", color: "#16a34a" },
      { id: "t_tool", name: "🛠️ソフト操作", color: "#475569" },
      { id: "t_bgm", name: "🎵BGM・効果音", color: "#9333ea" }
    ]
  },
  {
    id: "review",
    name: "批評・資料",
    color: "#475569",
    tags: [
      { id: "t_rev_game", name: "🎮ゲーム批評", color: "#334155" },
      { id: "t_rev_anime", name: "📺アニメ批評", color: "#475569" },
      { id: "t_rev_movie", name: "🎬映画・ドラマ批評", color: "#64748b" },
      { id: "t_ref_other", name: "📚他作を参考", color: "#0f766e" },
      { id: "t_ref_anime", name: "📺アニメ", color: "#2563eb" },
      { id: "t_ref_game", name: "🎮ゲーム", color: "#4f46e5" },
      { id: "t_ref_novel", name: "📖ノベル", color: "#7c3aed" }
    ]
  }
];
