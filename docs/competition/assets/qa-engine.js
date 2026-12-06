"use strict";

// Evidence is selected per part of the question. Factual sentences and URLs come
// from the published corpus, including on devices with no model or network.
const campusAnswer = (() => {
  const segmenter = typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("zh", {granularity: "word"}) : null;
  const aliases = [
    [/研讨间|小组讨论室|小组研讨室|自习室|study rooms?/gi, "小组学习室"],
    [/培训教室|training rooms?/gi, "培训室"],
    [/账号|帐号|account/gi, "账户"], [/登入|登錄/g,"登录"],
    [/预定|预订|订房|book(?:ing)?|reserv(?:e|ation)/gi, "预约"],
    [/(?:想|打算|准备|计划)约(?:个|一间)?/g, "预约"],
    [/图书(?:借阅)?证|学生卡|校园一卡通/g, "校园卡"],
    [/成绩证明单|transcripts?/gi, "成绩单"],
    [/转系|转到其他专业/g, "转专业"],
    [/借的书还晚了|还晚了|还书超时|没按时还书/g,"逾期还书"],
    [/换专业/g, "转专业"],
    [/非得连校园网|非得用校园网/g,"需要连接校园内网"],
    [/春季学期|春季开学|第二个学期/g, "第二学期"],
    [/秋季学期|第一个学期/g, "第一学期"],
    [/academic calendar/gi, "校历"],
    [/wifi|wi-fi|无线网(?:络)?/gi, "无线网络"],
    [/vpn/gi, "VPN"],
    [/归还图书|还图书/g, "还书"],
    [/毕业证明书/g, "毕业证明"],
    [/how many people|几位同学|几名同学|几个人|多少位/g, "几人"],
    [/能坐|装下|坐得下|容得下/g, "容纳"],
    [/凌晨|深夜|半夜/g, "夜间"],
    [/礼拜六|星期六|礼拜日|星期天|星期日|周六|周日/g, "周末"],
  ];
  function normalize(input) {
    let text = String(input || "").normalize("NFKC").toLowerCase()
      .replace(/[–—−~～]/g, "-").replace(/(20\d{2})\s*[-/至]\s*(?:20)?(\d{2})(?!\d)/g, "$1-$2")
      .replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, "$1");
    for (const [pattern, replacement] of aliases) text = text.replace(pattern, replacement);
    return text;
  }
  const stop = new Set(("我 我们 你 他们 有没有 可以 能否 怎么 怎么样 如何 什么 请问 请教 想问 知道 想要 需要 是否 这个 那个 " +
    "关于 一下 如果 请帮 想知道 请告诉 可以说 学校 校园 大学 香港 中文 大学生 学生 图书馆 比如 或者 以及 " +
    "那么 为什么 请 问 了 呢 啊 吗 在 是 的 我是 请给 帮我 查查 去哪 有什么 办理 可以用 请帮忙 还有").split(" "));
  function tokens(text) {
    const found = new Set();
    for (const match of text.match(/[\u3400-\u9fff]+|[a-z]+\d*[a-z]*|\d{2,}(?:-\d{2})?/gi) || []) {
      if (!/[\u3400-\u9fff]/.test(match)) { found.add(match); continue; }
      if (segmenter) for (const {segment} of segmenter.segment(match)) {
        if (segment.length > 1 && !stop.has(segment)) found.add(segment);
      }
      for (let i = 1; i < match.length; i++) {
        const pair = match.slice(i - 1, i + 1);
        if (!stop.has(pair)) found.add(pair);
      }
    }
    return found;
  }

  // Explicit subject boundaries prevent, for example, policies for study rooms,
  // editing studios and training rooms from being interchanged.
  const subjects = [
    ["学习室", /小组学习室|学习室|小组讨论间/], ["培训室", /培训室|分享会|培训场地|培训会|讲座场地|办讲座/],
    ["剪辑室", /剪辑室|剪片|剪视频/], ["静音舱", /静音舱/], ["互动空间", /互动空间/],
    ["校历", /校历|第[一二]学期|学期.*开[学课]|开[学课].*学期/],
    ["成绩单", /成绩单|ta108/], ["转专业", /转专业/], ["奖学金", /奖学金/],
    ["借阅", /借[阅书期]|借.{0,4}[几本册项]|借多久|普通馆藏|馆藏借期|还书|续借|逾期还|过期还书/],
    ["会议室", /会议室/], ["校外访问", /校外访问|VPN/],
  ];
  const intents = [
    ["账户", /账户|登录|用什么号/],
    ["容量", /容量|容纳|哪间合适|几人|多少人|人数|组团|拼团|一个人|两个人|\d+\s*[人位]|[一二两三四五六七八九十百]+[人位]/],
    ["预约提前", /提前.{0,6}(?:天|日|多久)|(?:几|多少)天.{0,4}(?:前|预约)|预约窗口|提前天数/],
    ["时长", /时长|几个?(?:小时|钟头)|多久|多长时间|小时|每次.{0,4}(?:多长|多久)/],
    ["手续", /怎样约|怎么约|如何约|怎样预约|怎么预约|如何预约|预约流程|申请流程|怎么申请|如何申请|代订|代约|预约途径/],
    ["离场", /离场|离开|走前|走之前|用完|散场|结束后|清理|归位/],
    ["价格", /收费|费用|学费|住宿费|免费|多少钱|多少元|价钱|价格|缴费/],
    ["地点", /位于|位置|地址|在哪(?!间)|去哪里|去哪儿|到哪里|到哪儿|哪一层|几楼|哪里办/],
    ["时间", /开学|开课|何时|什么时候|日期|哪天|几号|几月|截止|入学时间/],
    ["开放", /周末|节假日|营业|开放时间|开放时段|几点|关门|开门|全天|24小时/],
    ["操作资格", /资格|条件|要求|申请对象|适用对象|申请人|哪些人|谁能|谁可以/],
    ["违约", /违约|迟到|爽约|取消|刷卡|签到/],
    ["联系方式", /邮箱|电话|怎么联系|联系方式/],
    ["概览", /预约规则|使用规则|借阅规则|预约须知/],
  ];
  const evidenceFor = {
    "账户": /账户|登录|校园卡|身份认证/,
    "容量": /\d+\s*[人位席座]|[一二两三四五六七八九十百]+[人位]|容纳|容量|人数/,
    "预约提前": /提前|预约窗口/,
    "时长": /小时|分钟|\d+\s*天|有效期|时长|期限/,
    "手续": /系统|表单|预约表|递交|分管|在线申请|线上申请|申请方式|申请步骤|预约方式|预约流程|预约入口|平台|登录|账户/,
    "离场": /离场|离开|归位|原位|清理|关灯|关门/,
    "价格": /免费|收费|费用|学费|住宿费|元|人民币|港币|cny/,
    "地点": /位于|位置|地址|[一二三四五六七八九\d]楼|[一二三四五六七八九\d]层|正门旁|前台|楼栋|两校轮换|校区/,
    "时间": /\d\s*[年月日]|星期|周[一二三四五六日]|学年|时间|截止/,
    "开放": /周末|节假日|全天|开放|工作日|\d\s*[:：点]|24\s*小时/,
    "操作资格": /允许|开放|对象|申请|条件|资格|至少|学生|组团|团体|仅教职工/,
    "违约": /违约|迟到|取消|刷卡|签到/,
    "联系方式": /@|\d{4}[- ]?\d{4}|联系方式|联系电话/,
    "概览": /预约|使用|借阅/,
  };
  const scopeYears = text => [...new Set(text.match(/20\d{2}-\d{2}/g) || [])];
  const rolePattern = /博士(?:研究)?生|本科生|研究生|交换生|教职工|国际生|国际本科生/g;
  const tags = (text, list) => list.filter(([, pattern]) => pattern.test(text)).map(([key]) => key);
  const relevantIntents = text => tags(text, intents).filter(key =>
    !(key === "时长" && /提前.{0,4}多久/.test(text) && !/小时|每次/.test(text)));

  // A matched room name alone says nothing about an unmentioned amenity or
  // service. Keep concrete objects and codes as required evidence anchors.
  const objects = [
    /投影(?:仪|幕布)?|放映机/, /停车(?:场|位)?|泊车/, /空调/, /宠物|猫狗|带狗|带猫/,
    /插座|充电/, /无线网络/, /麦克风|话筒/, /饮水机|饮用水/, /餐厅|食堂|餐饮/,
    /宿舍|宿营|住宿/, /天气|气温|下雨|台风|降雨/, /机器人/, /游泳池|泳池/,
    /手提电脑|笔记本电脑/, /医学|临床/, /学费/, /住宿费/, /奖学金/,
    /迟到|迟到几分钟/, /打印/, /纸质/, /电子版|电子文件/, /失物|遗失/, /校园卡/,
  ];
  function specificObjects(text) {
    const selected=objects.filter(pattern=>pattern.test(text));
    for (const code of text.match(/\b[a-z]{2,}\s*\d{2,}\b/gi) || []) selected.push(new RegExp(code.replace(/\s/g,"\\s*"),"i"));
    return selected;
  }
  function subjectDetail(text) {
    let detail=text;
    for (const [,pattern] of subjects) detail=detail.replace(new RegExp(pattern,"g")," ");
    return detail.replace(/怎么|如何|请问|我想知道|请告诉我|里面|有没(?:有)?|可不可以|可否|能不能|可以|是否|具体|帮我|学生|图书馆|的话|我想|学校|请教|到底|办理|预约|想要|规定|规则|一下|我和|我们|那边|这边|有没有|是不是|需要|什么|是否|要不要|这个|那个/g," ");
  }
  const rows = [];
  const frequency = new Map();
  function index() {
    if (rows.length) return;
    for (const doc of campusEvidence) {
      for (const p of doc.passages) {
        const topic = normalize(p.topic);
        const head = normalize([p.topic, p.terms || "", doc.title.split("|")[0]].join(" "));
        const body = normalize(p.text);
        const all = head + " " + body;
        const words = tokens(all);
        for (const word of words) frequency.set(word, (frequency.get(word) || 0) + 1);
        const passageScope=tags(topic+" "+body+" "+normalize(p.terms),subjects);
        rows.push({doc, p, topic, head, body, words, headWords:tokens(head), topicWords:tokens(topic),
          subjects:passageScope.length ? passageScope : tags(all,subjects), years:scopeYears(all)});
      }
    }
  }
  const weight = word => Math.log(1 + rows.length / (1 + (frequency.get(word) || 0)));
  const queryWords = q => [...tokens(q)].filter(word => frequency.has(word));

  // Only meaningful subject words can establish what a question is about.
  // Discarding unknown terms before ranking would let "library" or "fee"
  // by itself produce answers about unrelated rooms and programmes.
  const framing = /学校|校园|图书馆|港中大|香港中文大学|深圳|老师好|同学们?|本人|个人|第一人称|麻烦|帮忙|请教|您好|你好|想要|想在|打算|准备|是否|可不可以|能不能|有没(?:有)?|可否|可以|需要|请问|一下|有啥|什么|哪个|哪一个|哪里|哪儿|哪一|怎么办|多久|多少|如何|怎么|怎样|大概|大约|具体|请给|应该|已经|关于|是指|是在|的话|比较|分别|这样|这么|相关|东西|大家|同样|我想|我的|我们|咱们|如果|现在|目前|今天|明天|后天|昨天|今年|周[一二三四五]|平时|一般|每次|一次|最多|至少|最长|最短|最晚|最早|一共|总共|能用|才能|用来|想用|要在|有个|找个|帮我|两个?|[零两一二三四五六七八九十百\d]+\s*(?:个|位|名|天|人|本|小时|周|月)|[0-9]+/g;
  const serviceWords = new Set(("申请 学校 学生 学年 学期 专业 项目 提供 参加 要求 有关 说说 解释 简单 " +
    "详细 请告诉我 问下 请帮 给出 告诉 办理 服务 政策 规定 规则 什么样 感觉 想知道 的确 意思 可选 " +
    "上限 下限 哪些 介绍 合适 开始 相较 我在 我有 我们 电脑 同学 两个 一个 哪间 里面").split(" "));
  function anchors(part) {
    let detail = subjectDetail(part);
    for (const [, pattern] of intents) detail = detail.replace(new RegExp(pattern, "g"), " ");
    detail = detail.replace(framing, " ");
    if (!segmenter) {
      // Preserve unseen multi-character objects even on browsers lacking ICU.
      return (detail.match(/[\u3400-\u9fff]{2,}/g) || []).flatMap(chunk => {
        const words = [...tokens(chunk)].filter(w => !serviceWords.has(w) && !stop.has(w));
        return words.length && !words.some(w => frequency.has(w)) ? words : [];
      });
    }
    return [...segmenter.segment(detail)].map(x => x.segment).filter(word =>
      word.length > 1 && /[\u3400-\u9fffa-z]/i.test(word) && !stop.has(word) && !serviceWords.has(word));
  }
  function rank(part, focus, years, roles, priorUrl) {
    const words = queryWords(part);
    const wanted = relevantIntents(part);
    const explicit = tags(part, subjects);
    const scope = explicit.length ? explicit : focus;
    const requiredObjects=specificObjects(part);
    const details=[...tokens(subjectDetail(part))];
    const content = [...new Set(anchors(part))];
    const unknown = content.filter(word => !frequency.has(word));
    const candidates = [];
    for (const row of rows) {
      if (scope.length && !scope.some(subject => row.subjects.includes(subject))) continue;
      if (years.length && !years.some(year => row.years.includes(year))) continue;
      if (requiredObjects.some(pattern=>!pattern.test(row.head+" "+row.body))) continue;
      const all = row.head+" "+row.body;
      if (!scope.length && !content.length && !requiredObjects.length && !(wanted.length && row.doc.url === priorUrl)) continue;
      if (unknown.some(word => !all.includes(word))) continue;
      if (content.length && !content.some(word => all.includes(word))) continue;
      if (/博士/.test(part) && !/博士|硕博/.test(row.topic+" "+row.body)) continue;
      if (/硕士/.test(part) && !/硕士|硕博/.test(row.topic+" "+row.body)) continue;
      if (!wanted.length && scope.length && details.length && !details.some(word=>row.words.has(word))) continue;
      const matchingIntent = wanted.filter(key => evidenceFor[key].test(row.body));
      if (wanted.length && !matchingIntent.length) continue;
      const rowRoles = row.body.match(rolePattern) || [];
      if (roles.length && rowRoles.length && !roles.some(role => rowRoles.includes(role))) continue;
      let lexical = 0, hits = 0;
      for (const word of words) {
        if (!row.words.has(word)) continue;
        hits++;
        lexical += weight(word) * (row.topicWords.has(word) ? 2 : row.headWords.has(word) ? 1.45 : 1);
      }
      if (!hits && !(scope.length && wanted.length && matchingIntent.length)) continue;
      if (!scope.length && (!hits || lexical < 5)) continue;
      let score = lexical / Math.sqrt(Math.max(1, words.length));
      for (const key of matchingIntent) score += relevantIntents(row.head).includes(key) ? 4 : 2;
      for (const role of roles) if (all.includes(role)) score += 2;
      if (scope.length && scope.some(s => row.topic.includes(s))) score += 2;
      if (years.some(y => row.topic.includes(y))) score += 2;
      if (priorUrl && row.doc.url === priorUrl) score += 5;
      candidates.push({row,score,lexical,hits,matchingIntent});
    }
    return candidates.sort((a,b) => b.score-a.score);
  }

  function chineseNumber(digits) {
    if (/^\d+$/.test(digits)) return Number(digits);
    const values = {零:0,一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9};
    let total = 0, last = 0;
    for (const c of digits) {
      if (c === "百" || c === "十") { total += (last || 1) * (c === "百" ? 100 : 10); last = 0; }
      else last = values[c] || 0;
    }
    return total + last;
  }
  function answerText(q, row) {
    const amount = q.match(/(\d+|[一二两三四五六七八九十百]+)\s*(?:个)?(?:人|位同学|名同学)/);
    if (!amount) return row.p.text;
    const n = chineseNumber(amount[1]);
    const rooms = [...row.body.matchAll(/(\d{3})\s*(?:培训室|房间|室).{0,10}?容纳\s*(\d+)\s*人/g)]
      .map(m => ({name:m[1], seats:Number(m[2])})).sort((a,b) => a.seats-b.seats);
    if (rooms.length >= 2 && n > 0) {
      const requested = rooms.find(room => new RegExp(room.name+"\\s*(?:室|培训室|教室|房间)").test(q));
      const fit = rooms.find(room => room.seats >= n);
      if (requested) return `按公布的座位数，${requested.name} 室${requested.seats >= n ? "可以" : "不足以"}容纳 ${n} 人。${row.p.text}`;
      if (fit) return `按公布的座位数，可选 ${fit.name} 室容纳 ${n} 人。${row.p.text}`;
      return `此页列出的两间教室均容纳不下 ${n} 人。${row.p.text}`;
    }
    const min = row.body.match(/至少\s*(\d+)\s*人/);
    if (min && n>0 && n<Number(min[1])) return `${n} 人未达到这项预约的最低人数要求。${row.p.text}`;
    return row.p.text;
  }

  function ask(question, prior = "") {
    index();
    const raw = String(question || "").trim().slice(0,700);
    const q = normalize(raw);
    const old = normalize(typeof prior === "string" ? prior : prior?.context || "");
    const currentFocus = tags(q,subjects);
    const followup = !currentFocus.length && /^(那|那么|如果|还|可以|能|要|用|需要|具体|本科生|研究生|提前|几|多少|每次|周末|它|这)/.test(q);
    const priorUrl = followup && /^(那|还有|该项目|这个项目|它|这个专业)/.test(q) ? prior?.answers?.[0]?.url : "";
    const focus = currentFocus.length ? currentFocus : followup ? tags(old,subjects) : [];
    const roleOnly=/^(?:那|那么|如果是|那如果是|换成|我是)?(?:博士(?:研究)?生|本科生|研究生|交换生|教职工|国际生)(?:呢|的话呢|可以吗)?[?？。]*$/.test(q);
    const baseQuestion = followup && roleOnly ? (old.replace(rolePattern,"")+" "+q) : q;
    const context = baseQuestion + (followup && focus.length ? " "+focus.join(" ") : "");
    const result = {supported:false, answers:[], unanswered:[], context, message:"当前收录的校园资料不足以可靠回答这个问题。可以补充具体房间、服务、项目或学年。"};
    if (!raw || !rows.length) return result;
    if (/还有.{0,4}(?:空位|位置|名额)|实时.{0,4}(?:空位|余量|状态)|(?:今天|明天|今晚|现在).{0,12}(?:空着|空闲|空位|有人用|有空吗)|替我预约|帮我(?:订|预订|预约)/.test(q)) {
      result.message="这里可以查询已公布的规则。实时空位和个人预约状态需要到校方预约系统查看。";
      return result;
    }
    let years = scopeYears(q);
    if (!years.length && followup) years = scopeYears(old);
    const explicitYears = q.match(/\b20\d{2}\b/g) || [];
    const roles = [...new Set(q.match(rolePattern) || [])];
    const parts = baseQuestion.split(/[？?！!；;，,、\n]+/).map(x => x.trim()).filter(Boolean);
    const probes = parts.filter(part => relevantIntents(part).length || /怎样|怎么|如何|谁|哪|吗|多少|什么|是否|能否/.test(part));
    // A preamble often names the item the final clause is asking about.
    const clauses = probes.length > 1 ? probes : [baseQuestion];
    for (const part of clauses.slice(0,8)) {
      const needs = relevantIntents(part);
      const subjectOnly = focus.includes("校历") && /开学|开课|学期/.test(part);
      const compareYears = years.length>1 && /相较|比较|对比|分别|两份|两个学年|两年/.test(q);
      const perYear = compareYears ? years : scopeYears(part).length ? scopeYears(part) : years;
      const yearSets = perYear.length > 1 && subjectOnly ? perYear.map(y=>[y]) : [perYear];
      for (const yy of yearSets) {
        let choices=rank(part,focus,yy,roles,priorUrl);
        if (explicitYears.length && !years.length) choices=choices.filter(c=>explicitYears.some(year=>(c.row.head+" "+c.row.body).includes(year)));
        const top=choices[0];
        if (!top) {result.unanswered.push(part);continue;}
        const covered = new Set();
        const selections = [top];
        if (focus.includes("借阅") && !roles.length && /借期|几本|多少本|借多久|馆藏/.test(q) && /本科生|研究生/.test(top.row.topic)) {
          const other = choices.find(candidate => candidate.row.doc.url === top.row.doc.url &&
            /本科生|研究生/.test(candidate.row.topic) && candidate.row.topic !== top.row.topic);
          if (other) selections.push(other);
        }
        for (const key of top.matchingIntent) covered.add(key);
        for (const key of needs) {
          if (covered.has(key)) continue;
          const other=choices.find(candidate => candidate.matchingIntent.includes(key) && candidate.score>=top.score*.55);
          if (other) {selections.push(other);other.matchingIntent.forEach(k=>covered.add(k));}
          else result.unanswered.push(part);
        }
        for (const choice of selections) {
          const r=choice.row;
          if (result.answers.length<6 && !result.answers.some(a=>a.url===r.doc.url && a.topic===r.p.topic)) {
            result.answers.push({text:answerText(q,r),topic:r.p.topic,title:r.doc.title,url:r.doc.url});
          }
        }
      }
    }
    result.supported=result.answers.length>0;
    if (result.supported) result.message=result.unanswered.length ? "部分问题缺少可核对的资料。" : "";
    result.unanswered=[...new Set(result.unanswered)];
    return result;
  }
  return ask;
})();
