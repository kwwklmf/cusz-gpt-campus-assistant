// Curated from the 36-page campus graph, November 2026. Edge descriptions are summaries checked against the linked source pages.
const campusGraph = {
  "nodes": [
    {
      "id": "丘成桐班",
      "label": "丘成桐班",
      "type": "organization"
    },
    {
      "id": "人工智能",
      "label": "人工智能",
      "type": "concept"
    },
    {
      "id": "数学科学",
      "label": "数学科学",
      "type": "concept"
    },
    {
      "id": "数学与应用数学",
      "label": "数学与应用数学",
      "type": "concept"
    },
    {
      "id": "八年直博贯通培养",
      "label": "八年直博贯通培养",
      "type": "method"
    },
    {
      "id": "香港中文大学(深圳)",
      "label": "香港中文大学（深圳）",
      "type": "organization"
    },
    {
      "id": "香港中文大学",
      "label": "香港中文大学",
      "type": "organization"
    },
    {
      "id": "深圳河套学院",
      "label": "深圳河套学院",
      "type": "organization"
    },
    {
      "id": "永平书院",
      "label": "永平书院",
      "type": "organization"
    },
    {
      "id": "研究生",
      "label": "研究生",
      "type": "person"
    },
    {
      "id": "全人培养",
      "label": "全人培养",
      "type": "concept"
    },
    {
      "id": "活力身心",
      "label": "活力身心",
      "type": "event"
    },
    {
      "id": "文化通识",
      "label": "文化通识",
      "type": "event"
    },
    {
      "id": "沟通联结",
      "label": "沟通联结",
      "type": "event"
    },
    {
      "id": "书院家宴",
      "label": "书院家宴",
      "type": "event"
    },
    {
      "id": "生涯赋能",
      "label": "生涯赋能",
      "type": "event"
    },
    {
      "id": "二零二六年至二零二七年度校历",
      "label": "2026–27 校历（暂定）",
      "type": "content"
    },
    {
      "id": "2026-27学年第一学期",
      "label": "2026–27 第一学期",
      "type": "event"
    },
    {
      "id": "2026-27学年第二学期",
      "label": "2026–27 第二学期",
      "type": "event"
    },
    {
      "id": "2026-27学年暑期课程",
      "label": "2026–27 暑期课程",
      "type": "event"
    },
    {
      "id": "2026-27学年独立探索期",
      "label": "2026–27 独立探索期",
      "type": "event"
    },
    {
      "id": "2026-27学年科目考试",
      "label": "2026–27 科目考试",
      "type": "event"
    },
    {
      "id": "2026-27学年加选/退选",
      "label": "2026–27 加选/退选",
      "type": "method"
    },
    {
      "id": "教务处",
      "label": "教务处",
      "type": "organization"
    },
    {
      "id": "二零二五年至二零二六年度校历",
      "label": "2025–26 校历",
      "type": "content"
    },
    {
      "id": "2025-26学年第二学期",
      "label": "2025–26 第二学期",
      "type": "event"
    },
    {
      "id": "2025-26学年第二学期科目考试",
      "label": "2025–26 第二学期科目考试",
      "type": "event"
    }
  ],
  "edges": [
    {
      "source": "丘成桐班",
      "target": "人工智能",
      "label": "双主修方向",
      "keywords": "专业设置,主修专业",
      "description": "丘成桐班的人工智能主修在港中大（深圳）修读。由深圳校区录取时，人工智能列第一主修，由香港中文大学录取时则列第二主修。",
      "urls": [
        "https://ccco.cuhk.edu.cn/page/417",
        "https://sai.cuhk.edu.cn/page/259"
      ]
    },
    {
      "source": "丘成桐班",
      "target": "数学科学",
      "label": "双主修方向",
      "keywords": "专业设置,主修专业",
      "description": "丘成桐班的数学科学主修在香港中文大学修读。由香港中文大学录取时，数学科学列第一主修，由港中大（深圳）录取时则列第二主修。",
      "urls": [
        "https://ccco.cuhk.edu.cn/page/417",
        "https://sai.cuhk.edu.cn/page/259"
      ]
    },
    {
      "source": "丘成桐班",
      "target": "数学与应用数学",
      "label": "单主修方向",
      "keywords": "专业设置",
      "description": "按中大合作办公室的专业设置，港中大（深圳）录取的丘成桐班学生可选择单主修数学与应用数学，香港中文大学录取学生的单主修方向为数学科学。",
      "urls": [
        "https://ccco.cuhk.edu.cn/page/417"
      ]
    },
    {
      "source": "丘成桐班",
      "target": "八年直博贯通培养",
      "label": "培养路径",
      "keywords": "培养路径",
      "description": "按中大合作办公室介绍，这一培养路径向部分学生开放申请。",
      "urls": [
        "https://ccco.cuhk.edu.cn/page/417"
      ]
    },
    {
      "source": "丘成桐班",
      "target": "香港中文大学(深圳)",
      "label": "成立",
      "keywords": "修读,培养,成立,隶属",
      "description": "香港中文大学（深圳）于 2026 年 4 月成立丘成桐班。",
      "urls": [
        "https://ccco.cuhk.edu.cn/page/417",
        "https://sai.cuhk.edu.cn/page/259"
      ]
    },
    {
      "source": "人工智能",
      "target": "香港中文大学(深圳)",
      "label": "深圳录取的第一主修",
      "keywords": "开设",
      "description": "按港中大（深圳）录取学生的丘成桐班双主修方案，香港中文大学（深圳）开设第一主修人工智能。",
      "urls": [
        "https://sai.cuhk.edu.cn/page/259"
      ]
    },
    {
      "source": "数学科学",
      "target": "香港中文大学",
      "label": "深圳录取的第二主修",
      "keywords": "开设",
      "description": "按港中大（深圳）录取学生的丘成桐班双主修方案，香港中文大学开设第二主修数学科学。",
      "urls": [
        "https://sai.cuhk.edu.cn/page/259"
      ]
    },
    {
      "source": "香港中文大学",
      "target": "香港中文大学(深圳)",
      "label": "合作办学",
      "keywords": "合作,联合开设",
      "description": "两校自 2023 年起联合开设多个双主修课程，计划从 2027–28 学年起开设首个文科双主修课程。",
      "urls": [
        "https://ccco.cuhk.edu.cn/node/553"
      ]
    },
    {
      "source": "香港中文大学(深圳)",
      "target": "深圳河套学院",
      "label": "博士阶段联合培养",
      "keywords": "联合培养",
      "description": "对选择相应直博培养路径的学生，港中大（深圳）在博士阶段与深圳河套学院开展联合培养。",
      "urls": [
        "https://ccco.cuhk.edu.cn/page/417"
      ]
    },
    {
      "source": "香港中文大学(深圳)",
      "target": "永平书院",
      "label": "成立书院",
      "keywords": "成立,隶属关系",
      "description": "香港中文大学（深圳）于 2025 年 6 月成立永平书院。这是学校的第七所书院。",
      "urls": [
        "https://duanfamily.cuhk.edu.cn/page/119"
      ]
    },
    {
      "source": "永平书院",
      "target": "研究生",
      "label": "核心学生群体",
      "keywords": "服务对象,核心群体",
      "description": "永平书院是该校首个以研究生为核心的书院。",
      "urls": [
        "https://duanfamily.cuhk.edu.cn/page/119"
      ]
    },
    {
      "source": "永平书院",
      "target": "全人培养",
      "label": "教育理念",
      "keywords": "核心理念",
      "description": "永平书院以全人培养为教育核心，通过五个活动模块组织书院生活。",
      "urls": [
        "https://duanfamily.cuhk.edu.cn/page/119"
      ]
    },
    {
      "source": "全人培养",
      "target": "活力身心",
      "label": "活动模块",
      "keywords": "包含,活动模块",
      "description": "永平书院通过“活力身心”促进健康生活。",
      "urls": [
        "https://duanfamily.cuhk.edu.cn/page/119"
      ]
    },
    {
      "source": "全人培养",
      "target": "文化通识",
      "label": "活动模块",
      "keywords": "包含,活动模块",
      "description": "永平书院通过“文化通识”提升学生的综合素养。",
      "urls": [
        "https://duanfamily.cuhk.edu.cn/page/119"
      ]
    },
    {
      "source": "全人培养",
      "target": "沟通联结",
      "label": "活动模块",
      "keywords": "包含,活动模块",
      "description": "永平书院通过“沟通联结”鼓励思想交流。",
      "urls": [
        "https://duanfamily.cuhk.edu.cn/page/119"
      ]
    },
    {
      "source": "全人培养",
      "target": "书院家宴",
      "label": "活动模块",
      "keywords": "包含,活动模块",
      "description": "永平书院将“书院家宴”列为五个活动模块之一，用于凝聚书院社区。",
      "urls": [
        "https://duanfamily.cuhk.edu.cn/page/119"
      ]
    },
    {
      "source": "全人培养",
      "target": "生涯赋能",
      "label": "活动模块",
      "keywords": "包含,活动模块",
      "description": "永平书院的“生涯赋能”模块关注学生的长远发展。",
      "urls": [
        "https://duanfamily.cuhk.edu.cn/page/119"
      ]
    },
    {
      "source": "香港中文大学(深圳)",
      "target": "二零二六年至二零二七年度校历",
      "label": "发布校历",
      "keywords": "制定,发布",
      "description": "香港中文大学（深圳）教务处发布的这份 2026–27 学年校历标为暂定。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/277"
      ]
    },
    {
      "source": "二零二六年至二零二七年度校历",
      "target": "2026-27学年第一学期",
      "label": "第一学期",
      "keywords": "包含,规定",
      "description": "暂定校历列出的第一学期从 2026 年 9 月 7 日至 12 月 18 日。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/277"
      ]
    },
    {
      "source": "二零二六年至二零二七年度校历",
      "target": "2026-27学年第二学期",
      "label": "第二学期",
      "keywords": "包含,规定",
      "description": "暂定校历列出的第二学期从 2027 年 1 月 11 日至 5 月 14 日。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/277"
      ]
    },
    {
      "source": "二零二六年至二零二七年度校历",
      "target": "2026-27学年暑期课程",
      "label": "暑期课程",
      "keywords": "包含,规定",
      "description": "暂定校历列出的暑期课程从 2027 年 5 月 31 日至 7 月 16 日。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/277"
      ]
    },
    {
      "source": "二零二六年至二零二七年度校历",
      "target": "2026-27学年独立探索期",
      "label": "独立探索期",
      "keywords": "包含,规定",
      "description": "暂定校历列出的独立探索期从 2026 年 12 月 28 日至 2027 年 1 月 10 日。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/277"
      ]
    },
    {
      "source": "2026-27学年第一学期",
      "target": "2026-27学年独立探索期",
      "label": "学期衔接",
      "keywords": "时间顺序,衔接",
      "description": "按暂定校历，独立探索期在第一学期科目考试结束后开始。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/277"
      ]
    },
    {
      "source": "2026-27学年第二学期",
      "target": "2026-27学年独立探索期",
      "label": "学期衔接",
      "keywords": "时间顺序,衔接",
      "description": "按暂定校历，独立探索期于 2027 年 1 月 10 日结束，第二学期次日开始。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/277"
      ]
    },
    {
      "source": "2026-27学年第二学期",
      "target": "2026-27学年科目考试",
      "label": "考试安排",
      "keywords": "关联,安排",
      "description": "按暂定校历，第二学期的科目考试从 2027 年 5 月 15 日至 5 月 22 日。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/277"
      ]
    },
    {
      "source": "2026-27学年第二学期",
      "target": "2026-27学年加选/退选",
      "label": "加选及退选",
      "keywords": "关联,安排",
      "description": "按暂定校历，第二学期的加选与退选从 2027 年 1 月 9 日至 1 月 22 日。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/277"
      ]
    },
    {
      "source": "香港中文大学(深圳)",
      "target": "教务处",
      "label": "校内部门",
      "keywords": "隶属关系",
      "description": "教务处是香港中文大学（深圳）的校内部门。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/250"
      ]
    },
    {
      "source": "教务处",
      "target": "二零二五年至二零二六年度校历",
      "label": "发布校历",
      "keywords": "发布",
      "description": "教务处公布了 2025–26 学年的校历。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/250"
      ]
    },
    {
      "source": "二零二五年至二零二六年度校历",
      "target": "2025-26学年第二学期",
      "label": "第二学期",
      "keywords": "包含",
      "description": "2025–26 学年的第二学期从 2026 年 1 月 5 日至 5 月 8 日。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/250"
      ]
    },
    {
      "source": "2025-26学年第二学期",
      "target": "2025-26学年第二学期科目考试",
      "label": "考试安排",
      "keywords": "后续活动",
      "description": "2025–26 学年的第二学期科目考试从 2026 年 5 月 9 日至 5 月 16 日。",
      "urls": [
        "https://registry.cuhk.edu.cn/page/250"
      ]
    }
  ],
  "sources": [
    {
      "url": "https://ccco.cuhk.edu.cn/page/417",
      "title": "丘成桐班 | 中大合作办公室"
    },
    {
      "url": "https://sai.cuhk.edu.cn/page/259",
      "title": "人工智能&数学科学双主修课程（丘成桐班） | 人工智能学院"
    },
    {
      "url": "https://ccco.cuhk.edu.cn/node/553",
      "title": "国际组织与全球治理 & 中国研究双主修课程 | 中大合作办公室"
    },
    {
      "url": "https://duanfamily.cuhk.edu.cn/page/119",
      "title": "书院简介 | 永平书院"
    },
    {
      "url": "https://registry.cuhk.edu.cn/page/277",
      "title": "二零二六年至二零二七年度校历（暂定） | 香港中文大学（深圳）教务处"
    },
    {
      "url": "https://registry.cuhk.edu.cn/page/250",
      "title": "二零二五年至二零二六年度校历 | 香港中文大学（深圳）教务处"
    }
  ],
  "entries": [
    {
      "id": "丘成桐班",
      "label": "丘成桐班"
    },
    {
      "id": "永平书院",
      "label": "永平书院"
    },
    {
      "id": "二零二六年至二零二七年度校历",
      "label": "2026–27 校历（暂定）"
    }
  ]
};
