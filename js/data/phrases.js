// 英文句库：点中文，出英文。
// 每句有两种写法：past 是“自己做”，ing 用来接“看”和“帮忙”。
//   看     → Observed the technician + ing
//   帮忙   → Assisted the technician in + ing
//   自己做 → past
// ing 留空的句子（例如上课、开会）不分程度，永远用 past；
// 这种句子最后可以多写一个程度给统计用，没写就当“自己做”。
// 想加自己的句子，照格式多写一行就好：
//   [类别, 中文, past, ing, [技能], 程度（可不写）]

const RAW = [
  // ── 打印机 ──────────────────────────────────────────
  ['print', '安装新的打印机 / 复印机', 'Installed a multifunction printer and completed the initial setup', 'installing a multifunction printer and completing the initial setup', ['Printer installation']],
  ['print', '把打印机接上网络、给 IP', 'Connected the printer to the office network and assigned an IP address', 'connecting the printer to the office network and assigning an IP address', ['Network printing', 'IP configuration']],
  ['print', '在电脑装打印机驱动', "Installed printer drivers on the users' computers and ran test prints", "installing printer drivers on the users' computers and running test prints", ['Driver installation', 'Network printing']],
  ['print', '设置扫描到文件夹', 'Set up scan-to-folder so that scanned documents were saved to a shared folder', 'setting up scan-to-folder so that scanned documents were saved to a shared folder', ['Scan and fax setup', 'File sharing']],
  ['print', '设置扫描到电邮', 'Configured scan-to-email and verified it with a test scan', 'configuring scan-to-email and verifying it with a test scan', ['Scan and fax setup']],
  ['print', '设置传真', 'Configured the fax function and tested it', 'configuring and testing the fax function', ['Scan and fax setup']],
  ['print', '加联络人到地址簿', 'Added user contacts to the printer address book', 'adding user contacts to the printer address book', ['Scan and fax setup']],
  ['print', '处理卡纸', 'Cleared a paper jam and checked the paper path for damage', 'clearing a paper jam and checking the paper path for damage', ['Printer maintenance']],
  ['print', '换碳粉', 'Replaced the toner cartridge and checked the print quality', 'replacing the toner cartridge and checking the print quality', ['Parts replacement']],
  ['print', '换感光鼓', 'Replaced the drum unit and printed a test page', 'replacing the drum unit and printing a test page', ['Parts replacement']],
  ['print', '换定影器', 'Replaced the fuser unit after the machine had cooled down', 'replacing the fuser unit after the machine had cooled down', ['Parts replacement', 'Workplace safety']],
  ['print', '换搓纸轮', 'Replaced the worn paper pickup rollers to fix a feeding problem', 'replacing the worn paper pickup rollers to fix a feeding problem', ['Parts replacement']],
  ['print', '换废粉盒', 'Replaced the waste toner container and cleaned the area around it', 'replacing the waste toner container and cleaning the area around it', ['Printer maintenance']],
  ['print', '清洁机器内部', 'Cleaned the inside of the machine, including the rollers', 'cleaning the inside of the machine, including the rollers', ['Printer maintenance']],
  ['print', '清洁扫描玻璃和自动输稿器', 'Cleaned the scanner glass and document feeder to remove lines from scanned copies', 'cleaning the scanner glass and document feeder to remove lines from scanned copies', ['Printer maintenance', 'Print quality troubleshooting']],
  ['print', '打测试页、看打印质量', 'Printed test pages and checked them for streaks, faded areas and colour problems', 'printing test pages and checking them for streaks, faded areas and colour problems', ['Print quality troubleshooting']],
  ['print', '颜色校准', 'Ran the colour calibration to correct the printed colours', 'running the colour calibration to correct the printed colours', ['Print quality troubleshooting']],
  ['print', '更新固件', 'Updated the printer firmware', 'updating the printer firmware', ['Printer maintenance']],
  ['print', '照清单做定期保养', 'Carried out preventive maintenance on a copier according to the service checklist', 'carrying out preventive maintenance on a copier according to the service checklist', ['Printer maintenance']],
  ['print', '修“打印机脱机”', 'Fixed a printer that appeared offline by checking its network connection and port settings', 'fixing a printer that appeared offline by checking its network connection and port settings', ['Network printing', 'Network troubleshooting']],
  ['print', '清掉卡住的打印队列', 'Cleared a stuck print queue by restarting the print spooler service', 'clearing a stuck print queue by restarting the print spooler service', ['Network printing', 'Windows troubleshooting']],
  ['print', '设部门密码 / 打印权限', 'Set up user codes to control and record printing by department', 'setting up user codes to control and record printing by department', ['Network printing']],
  ['print', '设默认双面 / 黑白', 'Set duplex and black-and-white printing as the default to reduce printing costs', 'setting duplex and black-and-white printing as the default to reduce printing costs', ['Network printing']],
  ['print', '大幅面打印机 / 绘图仪', 'Loaded roll media and tested a wide-format printer', 'loading roll media and testing a wide-format printer', ['Wide-format printing']],
  ['print', '查错误代码', 'Looked up the error code in the service manual and checked the related parts', 'looking up the error code in the service manual and checking the related parts', ['Printer maintenance', 'Product knowledge']],
  ['print', '拆机、认识零件', 'Dismantled a used copier to study its main parts', 'dismantling a used copier to study its main parts', ['Product knowledge']],
  ['print', '翻新旧机', 'Cleaned and tested a refurbished copier before delivery', 'cleaning and testing a refurbished copier before delivery', ['Printer maintenance']],

  // ── 网络 ────────────────────────────────────────────
  ['net', '拉网线、贴标签', 'Laid and labelled network cables for new workstations', 'laying and labelling network cables for new workstations', ['Network cabling']],
  ['net', '压水晶头、测线', 'Crimped RJ45 connectors and tested the cables with a cable tester', 'crimping RJ45 connectors and testing the cables with a cable tester', ['Network cabling']],
  ['net', '打墙上的网口面板', 'Terminated network cables at a wall outlet and tested the connection', 'terminating network cables at a wall outlet and testing the connection', ['Network cabling']],
  ['net', '整理机柜的线', 'Tidied and labelled the cables in the network rack', 'tidying and labelling the cables in the network rack', ['Network cabling']],
  ['net', '换坏掉的网线', 'Replaced a faulty network cable and confirmed that the connection was stable', 'replacing a faulty network cable and confirming that the connection was stable', ['Network cabling', 'Network troubleshooting']],
  ['net', '设固定 IP', 'Assigned static IP addresses to devices and recorded them', 'assigning static IP addresses to devices and recording them', ['IP configuration']],
  ['net', '解决 IP 冲突', 'Resolved an IP address conflict between two devices', 'resolving an IP address conflict between two devices', ['IP configuration', 'Network troubleshooting']],
  ['net', '设置路由器', 'Configured a wireless router with a new network name and password', 'configuring a wireless router with a new network name and password', ['Router and switch setup', 'Wi-Fi setup']],
  ['net', '装交换机', 'Installed a network switch and connected the office devices to it', 'installing a network switch and connecting the office devices to it', ['Router and switch setup']],
  ['net', '装 Wi-Fi AP', 'Mounted a wireless access point and checked the signal coverage', 'mounting a wireless access point and checking the signal coverage', ['Wi-Fi setup']],
  ['net', '测 Wi-Fi 信号', 'Measured the Wi-Fi signal strength in different areas of the office', 'measuring the Wi-Fi signal strength in different areas of the office', ['Wi-Fi setup']],
  ['net', '查为什么断线', 'Traced a connection problem by checking the cables, link lights and IP settings', 'tracing a connection problem by checking the cables, link lights and IP settings', ['Network troubleshooting']],
  ['net', '用 ping / tracert 测试', 'Used the ping and tracert commands to test network connectivity', 'using the ping and tracert commands to test network connectivity', ['Network troubleshooting']],
  ['net', '设共享文件夹', 'Set up a shared folder and checked the access permissions', 'setting up a shared folder and checking the access permissions', ['File sharing']],
  ['net', '测网速', 'Ran internet speed tests and compared the results with the subscribed plan', 'running internet speed tests and comparing the results with the subscribed plan', ['Network troubleshooting']],
  ['net', '设 VPN', 'Set up a VPN connection for remote access and tested it', 'setting up a VPN connection for remote access and testing it', ['Router and switch setup', 'Security']],
  ['net', 'CCTV 主机接网', 'Connected a CCTV recorder to the network and checked the camera views', 'connecting a CCTV recorder to the network and checking the camera views', ['Router and switch setup']],
  ['net', '画网络图', "Drew a simple network diagram of the client's office", "drawing a simple network diagram of the client's office", ['Network troubleshooting', 'Service documentation']],

  // ── 系统支持 ────────────────────────────────────────
  ['sys', '组装电脑', 'Assembled a desktop computer and checked that all parts were detected', 'assembling a desktop computer and checking that all parts were detected', ['PC assembly']],
  ['sys', '拆机清灰', 'Dismantled and cleaned a desktop computer to improve cooling', 'dismantling and cleaning a desktop computer to improve cooling', ['PC assembly']],
  ['sys', '加内存', 'Upgraded the RAM and confirmed the new capacity in the system settings', 'upgrading the RAM and confirming the new capacity in the system settings', ['Hardware upgrade']],
  ['sys', '换 SSD、克隆资料', 'Replaced the hard disk with an SSD and cloned the existing data', 'replacing the hard disk with an SSD and cloning the existing data', ['Hardware upgrade', 'Data backup']],
  ['sys', '换笔记本电池', 'Replaced a laptop battery and tested the charging', 'replacing a laptop battery and testing the charging', ['Hardware upgrade']],
  ['sys', '安装 Windows', 'Installed Windows and the required drivers on a computer', 'installing Windows and the required drivers on a computer', ['OS installation', 'Driver installation']],
  ['sys', '更新 Windows', 'Ran Windows updates and checked that the computer restarted normally', 'running Windows updates and checking that the computer restarted normally', ['Windows troubleshooting']],
  ['sys', '修开不了机的电脑', 'Diagnosed a computer that could not start by testing the power supply, RAM and disk', 'diagnosing a computer that could not start by testing the power supply, RAM and disk', ['Windows troubleshooting', 'Hardware upgrade']],
  ['sys', '改 BIOS / 启动顺序', 'Checked the BIOS settings and changed the boot order', 'checking the BIOS settings and changing the boot order', ['Windows troubleshooting']],
  ['sys', '电脑太慢，帮它变快', 'Improved a slow computer by removing unneeded startup programs and checking the disk health', 'improving a slow computer by removing unneeded startup programs and checking the disk health', ['Windows troubleshooting']],
  ['sys', '备份资料', 'Backed up user data to an external drive before the repair', 'backing up user data to an external drive before the repair', ['Data backup']],
  ['sys', '恢复资料', 'Restored user files from a backup and checked that they could be opened', 'restoring user files from a backup and checking that they could be opened', ['Data backup']],
  ['sys', '旧电脑资料搬到新电脑', 'Transferred files and settings from an old computer to a new one', 'transferring files and settings from an old computer to a new one', ['Data backup']],
  ['sys', '杀毒', 'Scanned a computer for malware and removed the detected threats', 'scanning a computer for malware and removing the detected threats', ['Security']],
  ['sys', '远程支援', "Connected to a user's computer remotely to solve a software problem", "connecting to a user's computer remotely to solve a software problem", ['Remote support']],
  ['sys', '建用户账号', 'Created user accounts and set the correct access rights', 'creating user accounts and setting the correct access rights', ['User account management']],
  ['sys', '电脑加入公司域', 'Joined a computer to the company domain and tested the login', 'joining a computer to the company domain and testing the login', ['User account management']],
  ['sys', '设置 Outlook 电邮', 'Set up an email account in Outlook and tested sending and receiving', 'setting up an email account in Outlook and testing sending and receiving', ['Software configuration']],
  ['sys', '检查服务器', 'Checked the server status, storage space and backup results', 'checking the server status, storage space and backup results', ['Server administration']],
  ['sys', '安装 UPS', 'Installed a UPS and tested the switch to battery power', 'installing a UPS and testing the switch to battery power', ['Hardware upgrade']],
  ['sys', '解决用户日常电脑问题', 'Answered user requests and solved common computer problems', 'answering user requests and solving common computer problems', ['Windows troubleshooting', 'Customer communication']],

  // ── 软件 ────────────────────────────────────────────
  ['soft', '安装和激活软件', "Installed and activated software on the users' computers", "installing and activating software on the users' computers", ['Software installation']],
  ['soft', '照客户需要设置软件', "Configured the software settings to match the client's workflow", "configuring the software settings to match the client's workflow", ['Software configuration']],
  ['soft', '更新软件', 'Updated the software and checked that the existing functions still worked', 'updating the software and checking that the existing functions still worked', ['Software installation', 'Software testing']],
  ['soft', '安装打印管理软件', 'Installed the print management software and added the users', 'installing the print management software and adding the users', ['Software installation', 'Network printing']],
  ['soft', '设置会计软件', 'Set up the accounting software and printed a sample invoice', 'setting up the accounting software and printing a sample invoice', ['Software configuration']],
  ['soft', '设置 POS 系统', 'Set up a point-of-sale system and connected the receipt printer', 'setting up a point-of-sale system and connecting the receipt printer', ['Software configuration']],
  ['soft', '重现错误、记录步骤', 'Reproduced a software error and recorded the steps that caused it', 'reproducing a software error and recording the steps that caused it', ['Software testing']],
  ['soft', '测试新功能', 'Tested new functions and reported the problems found', 'testing new functions and reporting the problems found', ['Software testing']],
  ['soft', '示范软件给用户看', 'Demonstrated the main functions of the software to users', 'demonstrating the main functions of the software to users', ['User training']],
  ['soft', '设置云端存储', "Set up cloud storage and synchronised the user's files", "setting up cloud storage and synchronising the user's files", ['Software configuration', 'Data backup']],
  ['soft', '检查软件授权', 'Checked software licences and recorded their expiry dates', 'checking software licences and recording their expiry dates', ['Service documentation']],
  ['soft', '更新网页', 'Updated the content of a web page and checked it on mobile and desktop screens', 'updating the content of a web page and checking it on mobile and desktop screens', ['Web maintenance']],
  ['soft', '写小功能', 'Developed a small feature and tested it before handing it over', 'developing a small feature and testing it before handing it over', ['Programming']],
  ['soft', '修 bug', 'Fixed a bug and tested the program again', 'fixing a bug and testing the program again', ['Programming', 'Software testing']],
  ['soft', '写脚本自动化', 'Wrote a small script to automate a repeated task', 'writing a small script to automate a repeated task', ['Programming']],

  // ── 数据库 ──────────────────────────────────────────
  ['db', '写 SQL 查资料', 'Wrote SQL queries to retrieve the required records', 'writing SQL queries to retrieve the required records', ['SQL queries']],
  ['db', '设计和建表', 'Designed and created database tables with suitable keys', 'designing and creating database tables with suitable keys', ['Database design']],
  ['db', '画 ERD', 'Drew an entity relationship diagram for the system', 'drawing an entity relationship diagram for the system', ['Database design']],
  ['db', '更新客户资料', 'Updated customer records in the database and checked them for errors', 'updating customer records in the database and checking them for errors', ['Database maintenance']],
  ['db', '整理重复或缺漏的资料', 'Cleaned duplicate and incomplete records in the data', 'cleaning duplicate and incomplete records in the data', ['Data cleaning']],
  ['db', '从 Excel 导入', 'Imported data from Excel into the database', 'importing data from Excel into the database', ['Data cleaning']],
  ['db', '备份数据库', 'Backed up the database and confirmed that the backup file was complete', 'backing up the database and confirming that the backup file was complete', ['Database maintenance', 'Data backup']],
  ['db', '恢复数据库', 'Restored a database backup in a test environment', 'restoring a database backup in a test environment', ['Database maintenance', 'Data backup']],
  ['db', '做报表', 'Prepared a report from the database using SQL and Excel', 'preparing a report from the database using SQL and Excel', ['Reporting', 'SQL queries']],
  ['db', '优化慢查询', 'Checked a slow query and added an index to improve it', 'checking a slow query and adding an index to improve it', ['SQL queries', 'Database maintenance']],
  ['db', '设数据库权限', 'Created database users and limited their access rights', 'creating database users and limiting their access rights', ['Database maintenance', 'Security']],
  ['db', '软件连接数据库', 'Connected the application to the database and tested the connection', 'connecting the application to the database and testing the connection', ['Database maintenance']],

  // ── 客户 ────────────────────────────────────────────
  ['client', '跟技术员出外勤', 'Followed the technician to client sites to provide on-site support', '', ['On-site service'], 'help'],
  ['client', '送机器、安装摆位', 'Delivered a machine to the client and set it up at the chosen location', 'delivering a machine to the client and setting it up at the chosen location', ['On-site service', 'Printer installation']],
  ['client', '送碳粉和耗材', 'Delivered toner and other supplies to clients', 'delivering toner and other supplies to clients', ['On-site service']],
  ['client', '回收旧机器', 'Collected an old machine from the client and brought it back to the office', 'collecting an old machine from the client and bringing it back to the office', ['On-site service']],
  ['client', '抄表', 'Recorded the meter readings of the copiers for billing', 'recording the meter readings of the copiers for billing', ['Meter reading']],
  ['client', '教客户用机器', 'Showed the client how to print, scan and replace the toner', 'showing the client how to print, scan and replace the toner', ['User training', 'Customer communication']],
  ['client', '介绍机器功能', 'Explained the basic features of the machine to the client', 'explaining the basic features of the machine to the client', ['Customer communication', 'Product knowledge']],
  ['client', '问清楚客户的问题', "Listened to the client's description of the problem and asked follow-up questions", '', ['Customer communication']],
  ['client', '填服务单、请客户签名', "Completed the service report and obtained the client's signature", "completing the service report and obtaining the client's signature", ['Service documentation']],
  ['client', '接客户电话', 'Answered support calls and recorded the details of each problem', 'answering support calls and recording the details of each problem', ['Customer communication']],
  ['client', '联络客户约时间', 'Contacted clients to arrange service appointments', 'contacting clients to arrange service appointments', ['Customer communication']],
  ['client', '现场勘察', 'Surveyed the site to check the power points, network points and available space', 'surveying the site to check the power points, network points and available space', ['On-site service']],
  ['client', '回访确认修好了', 'Followed up with the client to confirm that the problem had been solved', 'following up with the client to confirm that the problem had been solved', ['Customer communication']],

  // ── 学习 ────────────────────────────────────────────
  ['learn', '公司介绍 / 迎新', 'Attended an orientation session about the company and its services', '', ['Product knowledge']],
  ['learn', '产品培训', 'Attended a product training session on multifunction printers', '', ['Product knowledge']],
  ['learn', '看说明书', 'Read the service manual to understand the machine structure', '', ['Product knowledge', 'Self-learning']],
  ['learn', '看技术员示范、做笔记', 'Watched the technician demonstrate the repair procedure and took notes', '', ['Product knowledge'], 'see'],
  ['learn', '学认零件', 'Learned to identify the main parts of a copier and their functions', '', ['Product knowledge']],
  ['learn', '学安全守则', 'Learned the safety steps for working with hot and electrical parts', '', ['Workplace safety']],
  ['learn', '练习拆装零件', 'Practised removing and refitting printer parts under supervision', '', ['Parts replacement']],
  ['learn', '练习压网线', 'Practised crimping network cables until they passed the cable test', '', ['Network cabling']],
  ['learn', '自学相关知识', "Studied networking concepts related to the day's work", '', ['Self-learning']],
  ['learn', '上网课（记得填题目）', 'Completed an online lesson on [topic]', '', ['Self-learning']],
  ['learn', '整理学习笔记', 'Organised notes on the problems and solutions learned during the week', '', ['Self-learning']],
  ['learn', '开会', 'Attended a team meeting to review the tasks for the week', '', ['Teamwork']],

  // ── 文书 ────────────────────────────────────────────
  ['admin', '清点和整理库存', 'Counted and organised spare parts and toner in the storeroom', 'counting and organising spare parts and toner in the storeroom', ['Stock management']],
  ['admin', '检查到货', 'Checked incoming stock against the delivery order', 'checking incoming stock against the delivery order', ['Stock management']],
  ['admin', '打包设备', 'Packed equipment for delivery', 'packing equipment for delivery', ['Stock management']],
  ['admin', '贴标签、记序列号', 'Labelled devices and recorded their serial numbers', 'labelling devices and recording their serial numbers', ['Stock management', 'Service documentation']],
  ['admin', '更新资产清单', 'Updated the asset list with device locations and serial numbers', 'updating the asset list with device locations and serial numbers', ['Service documentation']],
  ['admin', '更新 Excel 记录', 'Updated the service records in Excel', 'updating the service records in Excel', ['Service documentation']],
  ['admin', '归档服务单', 'Filed service reports and delivery orders', 'filing service reports and delivery orders', ['Service documentation']],
  ['admin', '准备报价单', 'Prepared quotation documents using the company template', 'preparing quotation documents using the company template', ['Service documentation']],
  ['admin', '准备工具和零件', 'Prepared the tools and spare parts needed for site visits', 'preparing the tools and spare parts needed for site visits', ['Teamwork']],
  ['admin', '安排当天路线', "Planned the route and schedule for the day's site visits", "planning the route and schedule for the day's site visits", ['Teamwork']],
  ['admin', '写操作步骤文档', 'Wrote a step-by-step guide for a common support task', 'writing a step-by-step guide for a common support task', ['Service documentation']],
  ['admin', '清理工作区', 'Cleaned and organised the workshop area', 'cleaning and organising the workshop area', ['Teamwork']],
];

export const PHRASES = RAW.map(([cat, zh, past, ing, skills, fixed], i) => ({ id: `${cat}${i}`, cat, zh, past, ing, skills, fixed: ing ? null : fixed || 'do' }));

// 按参与程度组成一句完整英文
export function sentence(p, lv) {
  if (!p.ing || lv === 'do') return `${p.past}.`;
  return lv === 'see' ? `Observed the technician ${p.ing}.` : `Assisted the technician in ${p.ing}.`;
}
