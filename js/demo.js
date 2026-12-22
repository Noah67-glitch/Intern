// 示例资料：全部是编的，存在另一个资料库（internlog-demo），不会碰到真的记录。
// 每次打开示例都会重新来过。
import * as store from './store.js';
import { fromB64 } from './files.js';
import { PHRASES, sentence } from './data/phrases.js';

const it = (zh, lv) => { const p = PHRASES.find((x) => x.zh === zh); return { id: store.newId(), pid: p.id, en: sentence(p, p.fixed || lv), zh, lv: p.fixed || lv, skills: p.skills }; };
const own = (en, lv, skills, zh = '') => ({ id: store.newId(), en, zh, lv, skills });
const work = (date, o) => ({ date, kind: 'work', place: 'onsite', visits: '', cats: [], brief: '', story: '', title: '', intro: '', items: [], remark: '', start: '09:00', end: '18:00', brk: 60, extra: '', extraNote: '', ...o });

const DAYS = [
  work('2027-01-04', { place: 'office', cats: ['learn', 'admin'], brief: '第一天报到，认识公司和工作间', title: 'Orientation and Admin Tasks', items: [it('公司介绍 / 迎新'), it('学安全守则'), it('清点和整理库存', 'help')] }),
  work('2027-01-05', { visits: 2, cats: ['print', 'net', 'client'], brief: '第一次出外勤，去装复印机', story: '早上跟技术员去一间会计楼装新的复印机。搬进去之后先拆固定胶带，不拆就开机会坏。接上网线，给它一个固定 IP，然后在三台电脑装驱动。下午去第二家换碳粉，顺便教店员怎么扫描。', items: [it('安装新的打印机 / 复印机', 'help'), it('把打印机接上网络、给 IP', 'see'), it('教客户用机器', 'help')] }),
  work('2027-01-06', { visits: 3, cats: ['print', 'client'], brief: '修卡纸，换搓纸轮', items: [it('处理卡纸', 'help'), it('换搓纸轮', 'see'), it('抄表', 'do')] }),
  work('2027-01-07', { place: 'office', cats: ['net', 'learn'], brief: '在公司练压水晶头', items: [it('练习压网线'), it('压水晶头、测线', 'help'), it('整理机柜的线', 'help')] }),
  work('2027-01-08', { visits: 2, cats: ['print', 'sys'], brief: '打印机脱机，原来是 IP 换了', end: '19:30', extra: '15', extraNote: '过路费', items: [it('修“打印机脱机”', 'help'), it('在电脑装打印机驱动', 'do'), it('填服务单、请客户签名', 'help')] }),
  work('2027-01-09', { place: 'office', cats: ['admin', 'learn'], end: '13:00', brk: 0, brief: '整理零件，写笔记', items: [it('准备工具和零件', 'do'), it('整理学习笔记')] }),

  work('2027-01-11', { visits: 2, cats: ['net', 'client'], brief: '新办公室拉网线', items: [it('拉网线、贴标签', 'help'), it('打墙上的网口面板', 'see'), it('压水晶头、测线', 'do')] }),
  work('2027-01-12', { visits: 1, cats: ['print'], brief: '设置扫描到文件夹', items: [it('设置扫描到文件夹', 'help'), it('设共享文件夹', 'do')] }),
  work('2027-01-13', { place: 'office', cats: ['sys', 'soft'], brief: '帮忙重装两台电脑', items: [it('备份资料', 'do'), it('换 SSD、克隆资料', 'help'), it('安装 Windows', 'do')] }),
  work('2027-01-14', { visits: 3, cats: ['print', 'client'], brief: '三家客户做保养', items: [it('照清单做定期保养', 'help'), it('清洁扫描玻璃和自动输稿器', 'do'), it('抄表', 'do')] }),
  work('2027-01-15', { place: 'office', cats: ['db', 'admin'], brief: '整理客户资料', items: [it('整理重复或缺漏的资料', 'do'), it('写 SQL 查资料', 'do'), it('更新 Excel 记录', 'do')] }),
  work('2027-01-16', { place: 'office', cats: ['learn'], end: '13:00', brk: 0, brief: '拆旧机认零件', items: [it('拆机、认识零件', 'help'), it('学认零件')] }),

  work('2027-01-18', { visits: 2, cats: ['net', 'print'], brief: '整间办公室打不出来', title: 'On-site Network Troubleshooting', intro: 'The day focused on finding out why a whole office could not print.', items: [own('Traced the fault to a damaged network cable between the switch and the printer.', 'help', ['Network troubleshooting'], '查出网线坏了'), it('换坏掉的网线', 'do'), it('在电脑装打印机驱动', 'do')] }),
  work('2027-01-19', { visits: 2, cats: ['print', 'client'], brief: '换感光鼓和碳粉', items: [it('换感光鼓', 'help'), it('换碳粉', 'do'), it('打测试页、看打印质量', 'do')] }),
  work('2027-01-20', { visits: 1, cats: ['net', 'sys'], brief: '装 Wi-Fi AP', end: '20:00', extra: '20', extraNote: '晚餐', items: [it('装 Wi-Fi AP', 'help'), it('测 Wi-Fi 信号', 'do'), it('设置路由器', 'help')] }),
  work('2027-01-21', { place: 'office', cats: ['db', 'soft'], brief: '做保养到期的报表', items: [it('做报表', 'do'), it('备份数据库', 'help')] }),
  { ...work('2027-01-22', {}), kind: 'ph', remark: 'Thaipusam' },
  work('2027-01-23', { place: 'office', cats: ['admin'], end: '13:00', brk: 0, brief: '检查到货，贴标签', items: [it('检查到货', 'do'), it('贴标签、记序列号', 'do')] }),

  work('2027-01-25', { visits: 2, cats: ['print', 'client'], brief: '扫描到电邮设不起来', items: [it('设置扫描到电邮', 'help'), it('教客户用机器', 'do')] }),
  work('2027-01-26', { visits: 1, cats: ['net', 'print'], brief: '新客户搬办公室', story: '今天去一家刚搬办公室的客户。到了之后发现墙上的网口没有一个有灯，技术员先检查机柜，原来是搬家公司把线全部拔掉，没有做记号。我们用测线仪一条一条找，我负责贴标签。最后把两台复印机接回去，打测试页都正常。今天学到搬之前一定要先拍照。' }),
];

const FIXES = [
  { date: '2027-01-08', cat: 'print', title: '打印机一直显示脱机', symptom: '四台电脑都打不出来，但打印机的网络灯是亮的，也 ping 得到。', cause: '路由器重启之后派了新的 IP，电脑还在找旧的。', fix: '1. 在打印机屏幕看现在的 IP\n2. 电脑的“打印机属性”里，把端口改成新的 IP\n3. 到路由器设 DHCP 保留，以后就不会再变' },
  { date: '2027-01-18', cat: 'net', title: '整间办公室突然不能打印', symptom: '打印机网口没有灯。', cause: '交换机到打印机的网线被椅子压断了。', fix: '换一条新的线，沿着墙边走，用线槽盖住。换之前先用测线仪确认，不要直接怪打印机。' },
  { date: '2027-01-14', cat: 'print', title: '复印有一条黑线，打印没有', symptom: '用自动输稿器复印才有线，放在玻璃上就正常。', cause: '输稿器旁边的窄玻璃沾到涂改液。', fix: '用微湿的无尘布擦那条窄玻璃，擦干再试。' },
];

// 画几张假照片。同一种只画一次。
const drawn = new Map();
function draw(paint) {
  if (!drawn.has(paint)) {
    const c = document.createElement('canvas'); c.width = 960; c.height = 720; const g = c.getContext('2d');
    g.fillStyle = '#cfdade'; g.fillRect(0, 0, 960, 720); g.fillStyle = '#b3c1c7'; g.fillRect(0, 520, 960, 200);
    const box = (x, y, w, h, f, r = 10) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    paint(g, box);
    g.fillStyle = '#16212a'; g.font = '600 30px sans-serif'; g.fillText('示例照片', 28, 52);
    drawn.set(paint, fromB64(c.toDataURL('image/jpeg', 0.85).split(',')[1], 'image/jpeg'));
  }
  return { blob: drawn.get(paint), w: 960, h: 720 };
}
const copier = (g, box) => { box(300, 330, 360, 290, '#f3f6f7'); box(300, 250, 360, 90, '#55656f'); box(330, 210, 300, 48, '#e2e9eb'); box(560, 270, 76, 46, '#7fc0e8', 4); [0, 1, 2].forEach((i) => { box(320, 400 + i * 70, 320, 56, '#dfe7ea', 6); box(440, 420 + i * 70, 80, 10, '#8b9aa2', 5); }); };
const cable = (g, box) => { box(330, 170, 300, 230, '#e8eef0', 14); ['#ee7c12', '#ee7c12', '#2c9a4b', '#2b6dc4', '#2b6dc4', '#2c9a4b', '#8a5733', '#8a5733'].forEach((c, i) => { box(356 + i * 32, 210, 22, 470, i % 2 ? c : '#fff', 6); if (!(i % 2)) { g.fillStyle = c; for (let y = 216; y < 676; y += 34) g.fillRect(356 + i * 32, y, 22, 14); } }); };
const rack = (g, box) => { box(250, 90, 460, 600, '#20282d', 6); for (let r = 0; r < 5; r++) { box(275, 120 + r * 110, 410, 84, '#39454c', 4); for (let i = 0; i < 12; i++) { box(288 + i * 32, 138 + r * 110, 24, 24, '#0a0e10', 3); if ((i * 7 + r * 5) % 3) { g.strokeStyle = ['#ee7c12', '#2c9a4b', '#2b6dc4', '#8a5733'][(i + r) % 4]; g.lineWidth = 9; g.beginPath(); g.moveTo(300 + i * 32, 152 + r * 110); g.quadraticCurveTo(300 + i * 32, 200 + r * 110, 340 + i * 26, 208 + r * 110); g.stroke(); } } } };
const desk = (g, box) => { box(120, 470, 720, 30, '#7d5a3e', 4); box(360, 250, 330, 200, '#20282d'); box(374, 264, 302, 172, '#8fc3e0', 4); box(505, 450, 40, 22, '#20282d', 2); g.fillStyle = '#e0b08e'; g.beginPath(); g.arc(240, 300, 62, 0, 7); g.fill(); box(160, 372, 160, 130, '#2b6dc4', 40); };

const PHOTOS = [
  ['2027-01-05', copier, 'Setting up a multifunction printer'], ['2027-01-07', cable, 'Crimping and testing RJ45 cables'], ['2027-01-11', rack, 'Labelled cables in the network rack'],
  ['2027-01-14', copier, 'Preventive maintenance on a copier'], ['2027-01-18', cable, 'The damaged network cable that was replaced'], ['2027-01-25', copier, ''],
  ['env', desk, 'Selfie at my workstation', 'selfie'], ['env', rack, 'Network rack in the workshop', 'place'],
];

export async function seed() {
  await store.wipe();
  await store.saveProfile({ name: 'Ng Ming Ming', studentId: '25ABC00000', programme: 'DCS', company: 'Example Sdn. Bhd.', payMonth: 800, payDay: 0 });
  for (const d of DAYS) await store.saveDay(d);
  for (const f of FIXES) await store.saveFix(f);
  let order = 1;
  for (const [date, paint, caption, slot = ''] of PHOTOS) await store.savePhoto({ ...draw(paint), date, caption, slot, order: order++ });
}
