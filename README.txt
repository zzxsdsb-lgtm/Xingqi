星栖｜电脑、手机与离线完整发布包
版本：final-v3-20261205

【这一版的来源】
以你最后提供的 xingqi-keepsake-sunrise-v3(1).html 为底稿制作。
保留这份最终稿的六幕故事、原始图片和声音、日出插画及其位置与大小。
浏览器标签页标题为“星栖”。

【本次新增与适配】
结尾“领取你的专属记忆”“重新体验”下方，增加相同下划线样式的
“参考资料与说明”。点开可阅读完整的 25 条参考资料、项目说明及致谢。
资料页保留此前提供的字体，关闭后回到原来的结尾。
手机保留浏览器原生横向触摸滚动，轻点带圆点的汉字显示东巴字形。
手机按阅读位置加载及释放场景图片，环境声按场景加载、淡出并释放，
音频依次解码，日出效果限定合成范围，以降低内存压力。

【电脑离线打开：不用安装任何东西】
1. 把整个 ZIP 下载到电脑，先完整解压。
2. 保留解压后的文件结构，index.html 和 assets 文件夹必须在同一层。
3. 双击 index.html，用 Chrome、Edge、Firefox 或 Safari 等浏览器打开。
4. 即使电脑断网也可阅读与交互；字体、插画、声音均随文件包附带。
5. 发送给另一台电脑时，请发送整个 ZIP，并让对方完整解压后打开。

请不要直接在压缩包预览中打开 index.html，也不要只发送一个 HTML 文件。
声音可能需要先点按或拖动画面，浏览器才允许播放；可使用页面上的声音开关。

【上传 GitHub Pages：这次请完整更新】
1. 解压 ZIP，把 index.html、整个 assets 文件夹、.nojekyll、README.txt
   及 INTEGRITY.json 一起放到用于发布的网站目录。请保留 assets 下的所有文件。
2. 这是新的完整包，新增了 reader.js、soundscape.js 和 image-window.js。
   请不要只更新 index.html 和 styles.css；请完整更新 index.html 及整个 assets。
3. 网站发布目录中应直接看见 index.html 和 assets，不要再套一层
   xingqi-final-v3 文件夹。ZIP 文件本身也不作为网页入口。
4. 若使用仓库根目录发布，在仓库 Settings → Pages 中选择发布分支，
   目录选择 /(root)。若原来已经配置好 Pages，沿用原来的发布设置即可。
5. 提交后等待 Pages 发布完成，再打开原来的网页地址。
6. 如果仍看到旧版本，刷新页面；必要时关闭旧标签页后重新打开，
   或用新的隐私浏览标签页确认已经更新。

【手机阅读】
用 Safari 或 Chrome 打开已发布的 GitHub Pages 地址，左右滑动阅读；
横屏能看到更完整的长卷。轻点拼字可归位，也可拖动拼字。
本包可以作为普通静态网页发布，不依赖在线字体、CDN、Python 或本地服务器。
电脑离线使用请按上面的“完整解压后打开 index.html”步骤操作。

【文件结构】
index.html                  页面与原始插画
assets/styles.css           样式与内嵌字体
assets/content-data.js      字形、文化科普与记忆卡数据
assets/sound-data.js        原始声音数据
assets/soundscape.js        声音播放逻辑
assets/image-window.js     场景图片加载管理
assets/reader.js            绘本交互逻辑
assets/references.js        参考资料阅读页交互
assets/REFERENCES-FONT-LICENSE.txt  补充字体许可
.nojekyll                   GitHub Pages 静态发布标记
INTEGRITY.json              来源、资源保留与文件校验信息

本包不要求你安装或运行 Python、Node.js 或构建工具。
