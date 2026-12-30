<h1 align="center">落音 Android 修改自用版</h1>  
<p align="center">在手机、平板和车机上，继续听自己喜欢的音乐。</p>

<p align="center">原项目：[**落音 LuoYin-music**](https://github.com/juanxinn/LuoYin-music)（作者 [juanxinn](https://github.com/juanxinn)）</p>

> [!IMPORTANT]  
> 本仓库基于落音修改自用，个人自用，欢迎尝鲜。

## 本仓库的修改

在落音 0.3.2 基础上的自用改动，自 0.4.0（versionCode 90）起成体系：

**界面**

- 首页顶部搜索栏摘除，改由底栏「搜索」直达，进入搜索页自动拉起输入法。
- 底栏仿网易云重设计：通栏落地极简图标式导航，选中项上浮展开文字；默认合并为单行四项，搜索、发现位次互换。
- 过长歌名跑马灯显示。

**交互**

- 播放详情页现在支持下滑收回。
- 首次启动自动申请在桌面固定应用图标（兜底 Trebuchet 新装应用不自动上桌面的老毛病，仅弹一次确认）。

**默认值与构建**

- 默认开启流畅模式（关闭液态玻璃特效）。
- 构建只出 arm64 包，不再产出 universal 包。
