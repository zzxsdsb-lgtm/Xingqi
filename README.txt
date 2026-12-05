《星栖》· 参考资料与说明版

一、在其他电脑上打开

1. 完整解压压缩包，再双击 index.html，用浏览器打开。
2. index.html 与 assets 文件夹必须放在同一级目录，保留文件夹内所有文件及文件名。
3. 字体、图片、音乐与音效均随包提供，无需安装字体或 Python，也无需另开本地服务器。
4. 浏览器可能要求先点击画面才能播放声音；如无声音，可点击作品右上角的声音按钮。
5. 将整个压缩包发给其他电脑，完整解压后即可按相同步骤打开。建议在桌面版 Chrome、Edge 或 Safari 中体验。

二、新增入口在哪里

完成最后的东巴文问答，进入纪念图页面后，在“领取你的专属记忆”“重新体验”下方点击“参考资料与说明”。
入口沿用相同的下划线格式。资料页可上下滚动，右上角“× 关闭”或 Esc 可返回作品。

三、上传 GitHub Pages

1. 新建或打开用于作品的 GitHub 仓库。使用 GitHub Free 时请选择公开仓库。
2. 在 Add file → Upload files 中上传本目录下的 index.html、完整 assets 文件夹及其他配套文件。
   index.html 必须直接位于仓库根目录。上传时保留 assets 这个文件夹层级，不要只上传 ZIP，也不要只上传 HTML。
3. 如果分批上传，等 index.html 和 assets 内全部文件都上传并提交后，再检查网页。
4. 进入 Settings → Pages → Build and deployment。
   Source 选择 Deploy from a branch；Branch 选择 main（或实际上传分支）；Folder 选择 /(root)；点击 Save。
5. 等待发布完成，再从同一页面点击 Visit site。分享这个网页地址即可在线体验。

包内单个文件均小于 25 MiB，可使用 GitHub 网页上传。本包为可发布的静态项目文件；没有代为创建仓库或线上发布。

四、文件结构

index.html：作品首页
assets/styles.css：作品样式及嵌入字体
assets/content-data.js：东巴文字、文化内容及纪念图数据
assets/sound-data.js：内嵌音乐与音效
assets/references.js：参考资料页交互
assets/REFERENCES-FONT-LICENSE.txt：补充字形字体授权说明
README.txt：本说明

GitHub 官方说明：
https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository
https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
