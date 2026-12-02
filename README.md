# 可灵 AI for DeepSeek Harness（国内版）

在 DeepSeek Harness Web 对话中用自然语言生成可灵图片和视频。插件支持文生图、
图生图、文生视频、图生视频和动作控制，也能上传参考素材、查询灵感值、跟踪任务
和预览结果。当前版本连接国内服务 `https://klingai.com/mcp/plugin`，请使用国内可灵账号授权。
[可灵 MCP 官方使用指南](https://klingai.com/app/mcp/guide)

## 快速开始

### 1. 安装插件并启动 Harness Web

准备 Node.js 24、Git、`pnpm` 和国内可灵账号。若尚未安装 `pnpm`，先运行 `npm install -g pnpm`。
在当前插件源码目录运行以下命令，安装包含新版 MCP 配置和三个技能的本地版本。
如果已安装兼容的 Harness CLI，可以把命令开头的 `npx --yes @deepseek-ai/dsh@0.2.2-rc.5` 换成 `dsh`。
[DeepSeek Harness 安装文档](https://github.com/deepseek-ai/deepseek-harness#run)

```bash
npx --yes @deepseek-ai/dsh@0.2.2-rc.5 plugin --profile web add "$PWD"
npx --yes @deepseek-ai/dsh@0.2.2-rc.5 web --host 127.0.0.1 --port 3080
```

如需安装已发布的 v1.0.0，可运行 `dsh plugin --profile web add github:klingai-dev/deepseek-plugin#v1.0.0`。该标签仅提供原生结果卡。要显示 MCP App，请使用包含本次修复的提交安装，并在重启后发送“打开可灵动作库，只查询”。

如果 Harness Web 已经在运行，安装完成后先停止旧进程，再运行第二条命令。

### 2. 在浏览器授权国内可灵账号

保持终端里的 Web 进程运行。首次连接可灵时，在自动打开的浏览器授权页登录并确认授权。
授权完成后回到 Harness Web（`http://127.0.0.1:3080`）。

### 3. 检查连接

首次使用 Harness Web 时，先在「设置 → 模型」配置对话用的模型，再选择工作区。
[Harness Web 使用指南](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/index.zh.md)

新建对话，输入 `/kling-ai`，再发送下面这条消息。

> 检查我的可灵账号是否已连接，并查看剩余灵感值。只查询，不创建生成任务。

插件会查询账号连接状态和剩余灵感值。准备生成时，会再核对当前账号可用的模型和规格。
[可灵 MCP 工具说明](https://github.com/klingai-tech/skills/blob/main/api-examples.md)

## 创建图片或视频

在加载了 `/kling-ai` 的对话中描述你想要的画面，也可以直接选择 `/kling-ai-generate-image` 或 `/kling-ai-generate-video`。
只需要提示词或分镜时可以直接说明；生成连续组图、全能参考视频或 HDR 视频时，插件会先核对当前账号可用的模型与规格。需要用参考图时，带上素材并说明它是
视频首帧、待编辑的原图还是风格参考。

- **文生图**　生成一张 16:9 的产品海报。一只深绿色保温杯放在浅灰水泥台上，柔和的侧光照亮杯身。
- **图生视频**　用我提供的图片作为首帧，生成一段 5 秒的 16:9 产品视频。镜头缓慢推近，产品保持静止。
- **查询已有任务**　查询可灵任务 `<任务编号>` 的进度，并返回可用的结果链接。

提交前，插件会列出模型、提示词、画幅、时长或分辨率、生成数量，并提醒你会消耗灵感值。
确认后，插件会提交一次任务，用返回的任务编号（`generationId`）跟踪进度。完成后可在
Harness 工具卡中预览，也可以通过「打开生成结果」保存文件。

## 常见问题

- **找不到 `/kling-ai`**　确认插件装在 `web` profile，重启 Harness Web，再新建对话。
- **授权页没打开、授权超时或提示未授权**　停止并重启 Harness Web，让插件重新发起浏览器授权。
  保持进程运行，在本轮打开的授权页面完成登录。插件的授权回调等待时间为 180 秒。
- **灵感值不足**　在国内可灵账号中补充可用灵感值后再提交。
- **链接打不开或返回 403**　复制结果链接时保留 `?` 之后的全部参数。若临时链接已失效，
  用原任务编号重新查询，并及时保存文件。

## 本地开发与验证

DeepSeek Harness 插件通过 Harness 官方 MCP tools bridge 和固定版本
`mcp-remote` 的标准 OAuth 流程连接国内服务。安装包只注册
`cordis.patch.yml` 中的 `https://klingai.com/mcp/plugin`，并且只创建一个
`Plugin-DeepSeek-kling-ai` MCP 客户端。

```bash
git clone https://github.com/klingai-dev/deepseek-plugin.git
cd deepseek-plugin
npm install
npm run build
npm run check
npm run verify:bridge
npm run verify:installed
dsh plugin --profile web add "$PWD"
dsh web --host 127.0.0.1 --port 3080
```

`verify:bridge` 使用本地模拟 OAuth/MCP。`verify:installed` 在临时 `DSH_HOME` 内安装和合成配置。

运行 `dsh --profile web --dump-config` 可在授权前检查有效配置。输出中应只出现
一个 `Plugin-DeepSeek-kling-ai` 客户端和国内 MCP 地址。

`mcp-remote` 通过 `--static-oauth-client-metadata` 将 DCR `client_name` 设为
`Plugin-DeepSeek`，携带 `X-Kling-Integration: Plugin-DeepSeek`，单次工具调用超时为 30 秒，浏览器授权回调等待 180 秒。
工具名使用 `mcp__Plugin-DeepSeek-kling-ai__` 前缀。

### 在聊天里查看 MCP App

在带有 MCP 资源读取和已认证 Fetch 路由的 Harness 桌面运行时（已验证
`0.2.2-rc.5`）中，生成工具返回后会打开可灵作品查看器。`element_list` 和
`element_get` 打开主体列表，`element_create` 打开创建主体页面，
`motion_library_list` 打开动作库。安装本地修改后，可新建对话发送
“打开可灵动作库，只查询”，直接验证页面。

插件按照国内服务的工具与页面对应关系，通过已有 MCP 连接读取远端 HTML，
在沙箱中渲染，并传入当前工具调用的参数和结果。页面查询通过 Harness 执行器；
发送消息到会话、打开外链和页面发起的上传或创建主体操作会请求用户确认。

`query_tasks` 保留原生结果预览，余额查询使用普通工具视图。页面无法读取、
握手超时或使用旧版 CLI（如 `0.1.0-rc.6`）时，工具调用仍可使用原生结果卡。
