// Every line KWREDi says in the games, in English and Egyptian Arabic.
// rec: one of KWREDi's original recordings (voice/<lang>/<rec>.mp3), per language.
// Lines without rec are recorded with Gemini TTS by scripts/make_voices.mjs into voice/<lang>/game/<key>.mp3;
// the game plays a clip only when voice/manifest.json says it was recorded from exactly this text.
window.KW_LINES = {
  // ---- original KWREDi recordings ----
  hi:      { rec: 'hi', en: "Hi, I'm KWREDi!", ar: 'أهلاً، أنا كي دبليو ريدي!' },
  hello:   { rec: 'greeting.default', en: "Hi, I'm KWREDi. What are we looking for today?", ar: 'أهلاً، أنا كي دبليو ريدي. بندوّر على إيه النهارده؟' },
  tickle:  { rec: 'fun.0', en: 'Hehe, that tickles!', ar: 'هيهي، ده بيزغزغ!' },
  boop:    { rec: 'fun.1', en: "Boop! Now let's find your home.", ar: 'بوب! يلا نلاقي بيتك.' },
  curious: { rec: 'fun.2', en: 'Small character, big curiosity.', ar: 'صغير آه، بس فضولي جدًا.' },
  eyes:    { rec: 'fun.3', en: 'All eyes on your next home.', ar: 'كلّي عيون على بيتك الجاي.' },
  home:    { rec: { en: 'fun.4' }, en: 'Intelligence has a new home.', ar: 'الذكاء لقى بيت جديد.' },
  always:  { rec: 'fun.5', en: 'Always curious. Always evolving. Always KWREDi.', ar: 'دايمًا بيسأل. دايمًا بيتعلّم. دايمًا جاهز.' },
  again:   { rec: 'again', en: 'Back on top! Shall we keep looking?', ar: 'رجعنا لفوق! نكمّل؟' },
  cheer:   { rec: 'cheer', en: 'Found some! Take a look.', ar: 'لقينا حاجات حلوة! يلا نشوفها.' },
  invest:  { rec: 'greeting.investment', en: 'Ready to explore your next investment?', ar: 'نشوف استثمارك الجاي؟' },

  // ---- Sky Tower ----
  streak:  { en: 'Perfect streak! Watch it grow!', ar: 'سلسلة مظبوطة! شوف الدور بيكبر!' },
  yes0:    { en: 'Yes!', ar: 'أيوه!' },
  yes1:    { en: 'Nailed it!', ar: 'جامد!' },
  yes2:    { en: 'So clean!', ar: 'نضيف!' },
  yes3:    { en: 'Wow!', ar: 'واو!' },
  careful0:{ en: 'Whoa, careful!', ar: 'حاسب! حاسب!' },
  careful1:{ en: 'Eek! Too close!', ar: 'يا ساتر! قربت!' },
  careful2:{ en: 'Hold steady!', ar: 'ثبّت إيدك!' },
  oops0:   { en: 'Oops! Floor gone!', ar: 'يا خبر! الدور وقع!' },
  oops1:   { en: 'Noooo! My floor!', ar: 'لاااا! الدور بتاعي!' },
  oops2:   { en: 'Uh-oh, down it goes!', ar: 'أوبس، نزل خالص!' },
  mega:    { en: 'Mega floor! Room to grow!', ar: 'دور ميجا! مساحة أكبر!' },
  pin:     { en: 'Pin point! Three perfect drops!', ar: 'دبوس الدقة! تلات مرات مظبوط!' },
  slow:    { en: 'Let me take a closer look.', ar: 'خليني أبص كويس.' },
  lm0:     { en: 'Taller than the Great Pyramid! Plus ten keys!', ar: 'أعلى من الهرم الأكبر! عشرة مفاتيح زيادة!' },
  lm1:     { en: 'Taller than Cairo Tower! Plus ten keys!', ar: 'أعلى من برج القاهرة! عشرة مفاتيح زيادة!' },
  lm2:     { en: 'Taller than the Iconic Tower! Plus ten keys!', ar: 'أعلى من البرج الأيقوني! عشرة مفاتيح زيادة!' },
  lm3:     { en: 'Taller than Burj Khalifa! Unbelievable!', ar: 'أعلى من برج خليفة! مش مصدق!' },
  near:    { en: 'Just three floors to beat your record!', ar: 'فاضل تلات أدوار وتكسر رقمك!' },
  record:  { en: 'What a tower! New record!', ar: 'إيه البرج ده! رقم قياسي!' },
  locked:  { en: 'Build more floors to unlock this district!', ar: 'ابني أدوار أكتر عشان تفتح المنطقة دي!' },
  skinNew: { en: 'New look! Do I look rich?', ar: 'لوك جديد! شكلي غني؟' },
  needKeys:{ en: 'I need more keys for that one!', ar: 'محتاج مفاتيح أكتر للوك ده!' },

  // ---- Compound Builder ----
  c_start: { en: "Let's build a whole compound!", ar: 'يلا نبني كمبوند كامل!' },
  c_villa: { en: 'Villa time! Two floors and a garden.', ar: 'وقت الفيلا! دورين وجنينة.' },
  c_town:  { en: 'A townhouse! It is narrow, so be careful.', ar: 'تاون هاوس! ضيق، خلي بالك.' },
  c_twin:  { en: 'Twin house! Two homes in one.', ar: 'توين هاوس! بيتين في بيت.' },
  c_apt:   { en: 'Apartment building! Five floors to go.', ar: 'عمارة سكنية! خمس أدوار.' },
  c_sold0: { en: 'Sold! Happy owners!', ar: 'اتباع! أصحابه مبسوطين!' },
  c_sold1: { en: 'Sold in a minute!', ar: 'اتباع في دقيقة!' },
  c_sold2: { en: 'Another one sold!', ar: 'واحد كمان اتباع!' },
  c_record:{ en: 'Best compound ever! New record!', ar: 'أحلى كمبوند! رقم قياسي!' },

  // ---- Home Setup ----
  f_start: { en: 'Help me set up this apartment! Swipe each item to its room.', ar: 'ساعدني نجهز الشقة! اسحب كل حاجة لأوضتها.' },
  f_wrong0:{ en: "That doesn't go there!", ar: 'دي مش مكانها!' },
  f_wrong1:{ en: 'Hmm, wrong room!', ar: 'لا لا، أوضة غلط!' },
  f_slow:  { en: 'Too slow! Quick, quick!', ar: 'اتأخرنا! بسرعة بسرعة!' },
  f_done:  { en: 'Apartment ready! The family is moving in!', ar: 'الشقة جاهزة! العيلة جاية تسكن!' },
  f_new:   { en: 'New apartment, new layout. Look closely!', ar: 'شقة جديدة وتقسيمة جديدة. ركّز!' },
  f_record:{ en: 'Interior designer of the year! New record!', ar: 'أحسن مصمم ديكور! رقم قياسي!' },

  // ---- Christmas ----
  x_hi:    { en: 'Ho ho home! Merry Christmas from KWREDi!', ar: 'هو هو! كريسماس سعيد من كي دبليو ريدي!' },
  x_on:    { en: 'Christmas mode on! Let it snow!', ar: 'وضع الكريسماس شغال! يلا تلج!' },
  x_off:   { en: 'Back to sunny days!', ar: 'رجعنا للشمس!' },
  x_go:    { en: 'Merry building! Let us go!', ar: 'بناء سعيد! يلا بينا!' },
  x_gift:  { en: 'A Christmas gift! Thank you!', ar: 'هدية الكريسماس! شكرًا!' },

  // ---- Home Hunt, drawers and spooky ghosts ----
  h_start: { en: "Let's find a new home! Catch the house the family wants.", ar: 'يلا نلاقي بيت جديد! امسك البيت اللي العيلة عايزاه.' },
  h_wish:  { en: 'New family, new dream home. Look up!', ar: 'عيلة جديدة وبيت أحلام جديد. بص فوق!' },
  h_found: { en: 'Found it! Welcome to your new home!', ar: 'لقيناه! أهلاً بيكم في بيتكم الجديد!' },
  h_record:{ en: 'Best home hunter ever! New record!', ar: 'أشطر واحد بيلاقي بيوت! رقم قياسي!' },
  w_pick:  { en: 'Pick a drawer and find your weapon!', ar: 'اختار درج ولاقي سلاحك!' },
  w_got:   { en: 'Ooh, nice one! Ghosts, watch out!', ar: 'الله! خلّوا بالكم يا أشباح!' },
  d_bonus: { en: 'A bonus drawer! Pick one!', ar: 'درج مفاجآت! اختار واحد!' },
  g_boo:   { en: 'Boo! A spooky ghost!', ar: 'بخ! شبح مخيف!' },
  g_zap:   { en: 'Ghost gone! This home is safe.', ar: 'الشبح مشي! البيت بقى أمان.' },

  // ---- Bosses, Key Maze and KWREDi's funny endings ----
  b_win:   { en: 'Boss down! The neighborhood is safe!', ar: 'الوحش وقع! الحي بقى أمان!' },
  h_time:  { en: 'Hurry, the family is waiting!', ar: 'بسرعة، العيلة مستنية!' },
  m_start: { en: "The keys are hidden in this maze. Let's find them all!", ar: 'المفاتيح مستخبية في المتاهة. يلا نلاقيهم كلهم!' },
  m_boss:  { en: 'All keys found! Now the boss ghost is here!', ar: 'لقينا كل المفاتيح! والشبح الكبير وصل!' },
  m_exit:  { en: "The door is open! Let's go home!", ar: 'الباب اتفتح! يلا على البيت!' },
  m_level: { en: 'Next compound, bigger maze!', ar: 'كمبوند جديد ومتاهة أكبر!' },
  d_ghost: { en: "Oh no, I'm a ghost now! Boo!", ar: 'يا خبر، بقيت شبح! بخ!' },
  d_splat: { en: "Splat! I'm a pancake!", ar: 'طاخ! بقيت فطيرة!' },
  d_zap:   { en: 'Zapped! My hair is everywhere!', ar: 'اتكهربت! شعري وقف!' },
  d_time:  { en: "Time's up! Five more minutes...", ar: 'الوقت خلص! خمس دقايق كمان...' },
  d_fall:  { en: 'Wheeeee! Catch me!', ar: 'وييييي! حد يمسكني!' },

  // ---- How to play (also the explainer video) and the arcade moments ----
  q_hi:      { en: 'Five games, one hero: me! Let me show you how to play.', ar: 'خمس ألعاب وبطل واحد: أنا! تعالى أوريك نلعب إزاي.' },
  q_tower:   { en: 'Sky Tower: tap to drop each floor right on top. Perfect drops build your combo!', ar: 'برج السما: دوس عشان تنزّل الدور فوق اللي تحته بالظبط. كل نزلة مظبوطة تكبّر الكومبو!' },
  q_compound:{ en: 'Compound: swipe to steer the crane, tap to drop, and sell every home!', ar: 'الكمبوند: اسحب عشان تحرّك الونش، ودوس عشان تنزّل، وبيع كل البيوت!' },
  q_furnish: { en: 'Home Setup: swipe each item to its room before the time runs out!', ar: 'جهّز الشقة: اسحب كل حاجة لأوضتها قبل ما الوقت يخلص!' },
  q_hunt:    { en: 'Home Hunt: drag me under the homes with the star, and stay away from the ghosts!', ar: 'دوّر على بيتك: حرّكني تحت البيوت اللي عليها نجمة، وابعد عن الأشباح!' },
  q_maze:    { en: 'Key Maze: swipe to run, tap to dash, grab every key and beat the boss!', ar: 'متاهة المفاتيح: اسحب عشان أجري، ودوس عشان أنطلق، ولمّ كل المفاتيح واهزم الوحش!' },
  q_combo:   { en: 'Keep your combo going for a rampage! Smash piñatas and grab the powers!', ar: 'خلّي الكومبو شغال وورّيهم لعب شديد! كسّر البينياتا ولمّ القوى!' },
  q_end:     { en: 'How far can you get? Play free, right now!', ar: 'هتوصل لفين؟ العب ببلاش دلوقتي!' },
  r_rampage: { en: 'Rampage! Nobody can stop me!', ar: 'لعب شديد! محدش يقدر يوقفني!' },
  r_pinata:  { en: 'A piñata! Smash it!', ar: 'بينياتا! كسّرها!' },
  r_gold:    { en: 'A golden ghost! Get him!', ar: 'شبح دهبي! امسكه!' },
  r_level:   { en: 'Level up! I feel bigger already!', ar: 'مستوى جديد! حاسس إني كبرت!' },
  r_box:     { en: 'A prize box! Tap it, tap it!', ar: 'صندوق هدايا! دوس عليه!' },
};
