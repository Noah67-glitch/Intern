// 固定资料：学校给的日期、柔佛公假、工作类别。
// 日期有变，改这个文件就好，其他文件不用动。

export const INTERNSHIP = { start: '2027-01-04', end: '2027-05-23' };

// 每份月报的范围和截止日（照老师的公告）
export const PERIODS = [
  { id: '2027-01', zh: '1 月', file: 'JAN 2027', en: 'January 2027', from: '2027-01-04', to: '2027-01-31', due: '2027-02-04' },
  { id: '2027-02', zh: '2 月', file: 'FEB 2027', en: 'February 2027', from: '2027-02-01', to: '2027-02-28', due: '2027-03-04' },
  { id: '2027-03', zh: '3 月', file: 'MAR 2027', en: 'March 2027', from: '2027-03-01', to: '2027-03-31', due: '2027-04-04' },
  { id: '2027-04', zh: '4 月', file: 'APR 2027', en: 'April 2027', from: '2027-04-01', to: '2027-04-30', due: '2027-05-04' },
  { id: '2027-05', zh: '5 月', file: 'MAY 2027', en: 'May 2027', from: '2027-05-01', to: '2027-05-23', due: '2027-05-27' },
];

// 整段实习，用来导出期末报告的素材
export const WHOLE = { id: 'all', zh: '期末素材', file: 'FINAL REPORT MATERIAL', en: 'January to May 2027', from: INTERNSHIP.start, to: INTERNSHIP.end };

// 要交的东西，按截止日排好
export const TASKS = [
  { id: 'env', zh: '工作环境照片', due: '2027-02-04', go: '#/env' },
  { id: '2027-01', zh: '1 月月报', due: '2027-02-04', go: '#/report/2027-01' },
  { id: '2027-02', zh: '2 月月报', due: '2027-03-04', go: '#/report/2027-02' },
  { id: '2027-03', zh: '3 月月报', due: '2027-04-04', go: '#/report/2027-03' },
  { id: '2027-04', zh: '4 月月报', due: '2027-05-04', go: '#/report/2027-04' },
  { id: 'final', zh: '期末报告', due: '2027-05-10', go: '#/report/all' },
  { id: '2027-05', zh: '5 月月报', due: '2027-05-27', go: '#/report/2027-05' },
];

// 柔佛 2027 年公假。maybe 表示官方注明日期可能变动，或公司不一定放。
// 来源：首相署 Jadual Hari Kelepasan Am Persekutuan dan Negeri 2027
export const HOLIDAYS = {
  '2027-01-22': { zh: '大宝森节', en: 'Thaipusam' },
  '2027-02-06': { zh: '农历新年', en: 'Chinese New Year' },
  '2027-02-07': { zh: '农历新年第二天', en: 'Chinese New Year (Second Day)' },
  '2027-02-08': { zh: '斋戒月首日', en: 'Awal Ramadan', maybe: true },
  '2027-02-09': { zh: '农历新年补假', en: 'Chinese New Year (Replacement Holiday)', maybe: true },
  '2027-03-10': { zh: '开斋节', en: 'Hari Raya Aidilfitri', maybe: true },
  '2027-03-11': { zh: '开斋节第二天', en: 'Hari Raya Aidilfitri (Second Day)', maybe: true },
  '2027-03-23': { zh: '柔佛苏丹华诞', en: 'Birthday of the Sultan of Johor' },
  '2027-05-01': { zh: '劳动节', en: 'Labour Day' },
  '2027-05-17': { zh: '哈芝节', en: 'Hari Raya Haji', maybe: true },
  '2027-05-20': { zh: '卫塞节', en: 'Wesak Day' },
};

// 8 种工作类别，对应水晶头 T568B 的 8 条线，由左到右。
// stripe: true 表示白色间条的那一条。
export const CATS = [
  { id: 'net', zh: '网络', en: 'Networking', part: 'Network Support', color: '#EE7C12', stripe: true, wire: '白橙' },
  { id: 'print', zh: '打印机', en: 'Printers and copiers', part: 'Printer Servicing', color: '#EE7C12', stripe: false, wire: '橙' },
  { id: 'sys', zh: '系统支持', en: 'System support', part: 'System Support', color: '#2C9A4B', stripe: true, wire: '白绿' },
  { id: 'soft', zh: '软件', en: 'Software', part: 'Software Support', color: '#2B6DC4', stripe: false, wire: '蓝' },
  { id: 'db', zh: '数据库', en: 'Database', part: 'Database Tasks', color: '#2B6DC4', stripe: true, wire: '白蓝' },
  { id: 'client', zh: '客户', en: 'Client service', part: 'Client Service', color: '#2C9A4B', stripe: false, wire: '绿' },
  { id: 'learn', zh: '学习', en: 'Training', part: 'Training', color: '#8A5733', stripe: true, wire: '白棕' },
  { id: 'admin', zh: '文书', en: 'Admin and stock', part: 'Admin Tasks', color: '#8A5733', stripe: false, wire: '棕' },
];
export const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));

// 这一天是什么日子
export const KINDS = [
  { id: 'work', zh: '上班' },
  { id: 'ph', zh: '公假', en: 'Public Holiday' },
  { id: 'leave', zh: '请假', en: 'On Leave' },
  { id: 'mc', zh: '病假', en: 'Medical Leave' },
  { id: 'off', zh: '休息', en: '' },
];
export const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));

// 参与程度：看 → 帮忙 → 自己做
export const LEVELS = [
  { id: 'see', zh: '看', full: '在旁边看' },
  { id: 'help', zh: '帮忙', full: '帮忙做' },
  { id: 'do', zh: '自己做', full: '自己动手' },
];

// 技能清单：AI 整理和句库都用这一份，统计才不会散掉
export const SKILLS = [
  ['net', 'Network cabling', '网络布线'],
  ['net', 'IP configuration', 'IP 设置'],
  ['net', 'Router and switch setup', '路由器与交换机'],
  ['net', 'Wi-Fi setup', '无线网络'],
  ['net', 'Network troubleshooting', '网络排错'],
  ['net', 'File sharing', '文件共享'],
  ['print', 'Printer installation', '打印机安装'],
  ['print', 'Network printing', '网络打印'],
  ['print', 'Printer maintenance', '打印机保养'],
  ['print', 'Parts replacement', '更换零件'],
  ['print', 'Print quality troubleshooting', '打印质量排错'],
  ['print', 'Scan and fax setup', '扫描与传真'],
  ['print', 'Wide-format printing', '大幅面打印'],
  ['sys', 'PC assembly', '电脑组装'],
  ['sys', 'Hardware upgrade', '硬件升级'],
  ['sys', 'OS installation', '系统安装'],
  ['sys', 'Windows troubleshooting', 'Windows 排错'],
  ['sys', 'Data backup', '数据备份'],
  ['sys', 'Remote support', '远程支援'],
  ['sys', 'User account management', '账号管理'],
  ['sys', 'Server administration', '服务器管理'],
  ['sys', 'Security', '安全防护'],
  ['soft', 'Driver installation', '驱动安装'],
  ['soft', 'Software installation', '软件安装'],
  ['soft', 'Software configuration', '软件设置'],
  ['soft', 'Software testing', '软件测试'],
  ['soft', 'Programming', '编程'],
  ['soft', 'Web maintenance', '网页维护'],
  ['db', 'SQL queries', 'SQL 查询'],
  ['db', 'Database design', '数据库设计'],
  ['db', 'Database maintenance', '数据库维护'],
  ['db', 'Data cleaning', '数据整理'],
  ['db', 'Reporting', '报表'],
  ['client', 'Customer communication', '客户沟通'],
  ['client', 'On-site service', '现场服务'],
  ['client', 'User training', '教用户使用'],
  ['client', 'Meter reading', '抄表'],
  ['learn', 'Product knowledge', '产品知识'],
  ['learn', 'Workplace safety', '工作安全'],
  ['learn', 'Self-learning', '自学'],
  ['admin', 'Service documentation', '服务单与文件'],
  ['admin', 'Stock management', '库存管理'],
  ['admin', 'Teamwork', '团队合作'],
].map(([cat, en, zh]) => ({ cat, en, zh }));
export const SKILL = Object.fromEntries(SKILLS.map((s) => [s.en.toLowerCase(), s]));
