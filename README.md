# 一线：实习工作记录

每天花两分钟记下做了什么，月底自动排好月报。做给要写 Monthly Progress Report 的实习生用。

- 手机记，电脑出报告，没有网络也能用
- 月报照学校的表格格式导出 Word，文件名自动取好
- 不需要账号，不需要付费，资料只存在自己的设备里

想先看效果，在网址后面加 `?demo=1`，里面的资料全部是编的。

---

## 放上网（只做一次）

1. 在 GitHub 打开这个仓库，进 **Settings → General**，拉到最底的 **Danger Zone**，按 **Change visibility** 改成 **Public**（免费账号的 Pages 只支持公开仓库）
2. 进 **Settings → Pages**，Source 选 **Deploy from a branch**，Branch 选 **main** 和 **/(root)**，按 **Save**
3. 等一两分钟，网址是 <https://noah67-glitch.github.io/Intern/>（I 要大写）
4. 用手机的 Chrome 打开，点右上角菜单，选 **添加到主屏幕**

代码是公开的，但你的名字、记录、照片都不在代码里，不会跟着上传。

以后改了代码，在 GitHub Desktop 按 **Commit** 再按 **Push**，过几分钟打开 App 就会问你要不要更新。

## 手机和电脑怎么互通

**方法一：传备份文件。** 手机上到「设置 → 下载备份」，把文件传到电脑，在电脑上「放入备份」。两边都改过也没关系，同一天会留比较新的那份。

**方法二：自动同步。** 在「设置 → 自动同步」接上自己的 GitHub 私人仓库。之后每次改动会自动变成一个 commit，另一台设备打开就会更新。

不管用哪一种，记录都只有你有。所以记得备份。

---

## 文件地图

想学网页项目怎么分文件，可以从这里开始看。每个文件开头都有一句话说明它负责什么。

```
index.html            网页的壳，几乎是空的，内容都由 js 放进去
css/app.css           所有的外观。最上面的 :root 是颜色
manifest.webmanifest  告诉手机：这个网页可以装成 App
sw.js                 离线使用、检查新版本

js/config.js          日期、截止日、公假、工作类别、技能   ← 最常改的是这个
js/data/phrases.js    英文句库                            ← 想加句子改这个
js/data/handbook.js   现场速查卡                          ← 想加速查改这个

js/app.js             起点。看网址，决定显示哪一页
js/views/             每一页一个文件：home 首页、day 写一天、report 月报……
js/nav.js             返回上一页
js/ui.js              画面零件：按钮、对话框、提示

js/logic.js           纯计算：漏记、工时、月报内容、技能统计
js/store.js           资料中心，读写都经过它
js/db.js              浏览器的数据库 IndexedDB
js/docx.js            产生 Word，或填进学校的模板
js/pdf.js             把照片合成 PDF
js/ai.js              给 AI 的提示词，和读懂 AI 的回答
js/files.js           文件名、下载、备份
js/sync.js            跟 GitHub 同步

tests/                自动测试，执行 node --test
vendor/fflate.js      别人写的压缩工具（docx 其实是 zip）
```

资料走的路线：画面（views）→ 资料中心（store）→ 数据库（db）。
要算什么就问 logic，它不碰画面，所以可以单独测试。

## 在电脑上试改

直接双击 `index.html` 打不开，因为浏览器不让本机文件互相读取。用 VS Code 装 **Live Server**，在 `index.html` 按右键选 **Open with Live Server**。

- 截止日或公假有变：改 `js/config.js`
- 新增了文件：记得加进 `sw.js` 最上面的清单，不然没网络时会缺文件
- 改了计算：执行 `node --test`，全部通过再 push

## 用到别人的东西

- [fflate](https://github.com/101arrowz/fflate)，MIT 授权
- [Saira Semi Condensed](https://github.com/Omnibus-Type/Saira) 字体，SIL Open Font License 1.1

授权全文在 `LICENSES.txt`。
