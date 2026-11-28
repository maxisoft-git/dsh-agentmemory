# Memory

[English](README.md) · [Русский](README.ru.md) · [简体中文](README.zh.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) [![DSH >= 0.2.2-rc.1](https://img.shields.io/badge/DSH-%3E%3D0.2.2--rc.1-blue.svg)](package.json)

Memory 在 DeepSeek Harness Web GUI 左侧边栏的面板列表（`sidebar.panellist`，id `dsh-agentmemory`，order 30）里添加一行 `Memory`（俄语界面为 `Память`）。这一行会在 `main` 区域打开一个整页视图，读取本地 agentmemory 守护进程：带内容和概念的记忆、教训、会话与记忆槽位，并提供按标签页的搜索、项目过滤、四个兼作标签页切换的计数块，以及每条记录的详情。页面只读——从不保存、修改、遗忘或导入记录，也不启动或安装守护进程。浏览器从不直接与守护进程通信：页面调用同源的 Host 路由，因此守护进程的 bearer 密钥留在 Host 进程中。

## 添加内容

| 行 | 作用 |
| --- | --- |
| `sidebar.panellist` 行，id `dsh-agentmemory`，order 30 | 左侧边栏中的 `Memory` 入口：标签来自插件自己的 `title` 语言键，图标是 memory-chip。 |
| `main` 页面，键 `dsh-agentmemory` | 整页视图：状态标签、带守护进程地址的副标题、`Refresh`、标签页搜索、项目菜单、四个计数块、四个标签页，以及可展开的记录和 `Copy` 操作。 |
| Host 路由 `/api/agentmemory/overview`、`/memories`、`/lessons`、`/sessions`、`/slots`、`refresh` | 同源 JSON 路由，读取守护进程并把精简后的记录交给页面；`POST /api/agentmemory/refresh` 清空 Host 侧缓存。 |
| Loader 行 `agentmemory-view` | 插入的一行 Host 配置，带可选的 `config` 块；Client 半边通过 `dsh.client` 声明，并注入三个客户端包。 |

## 安装

DSH 0.2.2-rc.1 或更新版本。

**在 DSH 中。** 用 **Plugins → Add plugin**，安装规格为 `github:maxisoft-git/dsh-agentmemory`。插件管理器会为整个配置档案安装它；新会话会加载它。

**从本地检出。** 先 `git clone https://github.com/maxisoft-git/dsh-agentmemory.git`，然后用 **Plugins → Add plugin** 安装这个绝对目录。

## 使用

1. 确认 agentmemory 守护进程已运行，且其 HTTP API 在该行配置的地址上应答（默认 `http://localhost:3111`）。可以用守护进程自带的命令检查：

   ```sh
   am-project health
   ```

2. 安装插件包并在 **Plugins** 中启用。侧边栏行和页面会在 Client 半边加载时出现——如果还没有这一行，刷新界面或新建一个会话。
3. 点击左侧边栏的 `Memory`。页面打开后显示状态标签（加载时为 `connecting…`，随后是 `online` 或 `offline`）、守护进程地址、`updated …`，以及四个计数块 `memories`、`lessons`、`sessions`、`slots`。
4. 用计数块或标签页 `Memories`、`Lessons`、`Sessions`、`Slots` 切换列表。每个标签页有自己的搜索提示（`Search memories`、`Search lessons`、`Search sessions`、`Search slots`）；输入后稍作延迟即过滤，`Escape` 清空输入框。记忆和教训在 Host 进程内按 title/content/concepts/files/type/project 与 content/context/tags/project 过滤；会话在浏览器内过滤；槽位按 label/description/content/scope 过滤。
5. 项目菜单（`All projects`）收窄记忆、教训和会话，并重新计算它们的计数；槽位没有项目，因此该计数块不随项目变化，并且在 `Slots` 标签页上菜单被禁用。所选的标签页和项目会被浏览器记住。
6. 展开一条记录可看到完整内容和元数据字段；`Copy` 把记录文本放进剪贴板。在 `Sessions` 标签页且没有搜索过滤时，`Show more` 按游标加载下一页。
7. `Refresh` 向刷新路由发送 POST，清空 Host 缓存并重新读取所有列表。
8. 守护进程不可用时，标签显示 `offline`，页面显示 `Agent memory is unavailable`，建议运行 `am-project health`，并提供 `Try again`。密钥被拒绝时显示 `key rejected`；请求被拒时会重新读取一次密钥，因此更换后的密钥文件无需重启即可生效。

   包含全部键的行配置：

   ```yaml
   - id: agentmemory-view
     name: 'dsh-agentmemory'
     config:
       baseUrl: http://localhost:3111   # or $AGENTMEMORY_URL
       secret: ''                       # leave empty; see Configuration
       secretFile: ~/.agentmemory/secret
       timeoutMs: 20000
   ```

## 配置

四个键都是可选的，从 Loader 行的 `config` 块读取。

| 键 | 默认值 | 含义 | 存放位置 |
| --- | --- | --- | --- |
| `baseUrl` | `http://localhost:3111`，或已设置的 `$AGENTMEMORY_URL` | agentmemory HTTP API 的根地址；末尾斜杠会被去掉。明文 `http://` 只接受 loopback（`127.0.0.0/8`、`::1`、`localhost`）；其他主机必须用 `https://`，带用户名或密码的 `baseUrl` 会被拒绝。 | Loader 行 `agentmemory-view` 的 `baseUrl` |
| `secret` | 空，或已设置的 `$AGENTMEMORY_SECRET` | 发给守护进程的 bearer 密钥。在配置档案里请保持为空：通过环境变量或密钥文件提供，绝不要把密钥字面量写进会提交的文件。 | Loader 行的 `secret`；环境变量作为后备 |
| `secretFile` | `~/.agentmemory/secret` | 当行配置和环境变量都没提供密钥时，从这个文件读取。值会缓存 15 秒。 | Loader 行的 `secretFile` |
| `timeoutMs` | `20000` | 单次守护进程请求的超时时间。 | Loader 行的 `timeoutMs` |

密钥解析顺序：行里的 `secret`，然后是 `$AGENTMEMORY_SECRET`，最后是 `secretFile`。`baseUrl` 里内嵌的凭据会在地址显示到页面或错误信息之前被剥离，因此带 userinfo 的 URL 不会把密钥暴露出去。

## 数据与网络

插件只与一个主机通信——配置的守护进程——而且只从 Host 进程发起：

- **出站。** `GET <baseUrl>/agentmemory/memories?limit=1000`、`/agentmemory/lessons?limit=500`、`/agentmemory/slots`、`/agentmemory/sessions?limit=…&project=…&cursor=…`；解析出密钥时每个请求都带 `Authorization: Bearer <key>`。默认目标是 loopback；带用户名或密码的 `baseUrl` 会被拒绝，非 loopback 的主机只有 `baseUrl` 使用 `https://` 时才被接受。没有遥测、没有其他主机、没有远程服务。
- **入站。** 浏览器调用上面的同源路由。Host 会拒绝不是来自 loopback 套接字或带有外部 `Origin` 的请求（`403`），对 `GET`/`HEAD` 以外的方法返回 `405`，刷新路由上只允许 `POST`，并发送 `cache-control: no-store`。
- **磁盘上。** 插件不写任何文件。需要时从 `secretFile` 读取密钥。页面把最后的标签页和项目过滤保存在浏览器的 `localStorage`，键为 `dsh-agentmemory:view`；里面没有守护进程的数据。
- **内存中。** 列表在 Host 进程中缓存 20 秒，解析后的密钥缓存 15 秒；`Refresh` 清空两者。
- **如何关闭。** 在 **Plugins** 中停用或移除插件包：侧边栏行和所有路由都会消失。把 `baseUrl` 指向另一个守护进程，就改变了唯一被访问的主机。

## 安全

[SECURITY.md](SECURITY.md) 说明如何报告漏洞、支持哪些版本以及处理流程。这个插件的专项报告——它读取什么、什么离开机器、使用哪些服务和路径——在 [SECURITY-AUDIT.md](SECURITY-AUDIT.md)。

页面只读：没有任何路由会写入守护进程，刷新路由只清空 Host 侧缓存。bearer 密钥不会到达浏览器。请通过 GitHub Security Advisories 私下报告：<https://github.com/maxisoft-git/dsh-agentmemory/security/advisories/new>。请不要为漏洞开公开 issue。

## 要求

- DSH 0.2.2-rc.1 或更新版本（`package.json` 里的 `engines.dsh`），Web GUI：插件包声明了 `dsh.client` 且 `platform: web`。
- Node.js 22.19.0 或更新版本（`engines.node`）。
- 正在运行的 agentmemory 守护进程，其 HTTP API 可在 `baseUrl` 访问，并有 bearer 密钥（默认 `~/.agentmemory/secret`）。插件不启动、不安装、也不配置守护进程。
- Client 半边只注册英文和俄文页面标签（`DICT.en`、`DICT.ru`）；其他语言的界面没有自己的字典。

## 开发

```sh
npm run verify       # node scripts/verify-bundle.mjs
```

没有构建步骤，也没有依赖。`scripts/verify-bundle.mjs` 是 CI 关卡：清单结构、`dsh.bundle.patch`、`locale/en.json`、`locale/ru.json` 和 `locale/zh.json`、README、`LICENSE`、`CHANGELOG.md`、`SECURITY.md`、`SECURITY-AUDIT.md`、Client 半边声明，以及绝对家目录路径检查。没有 `test` 脚本。

要在本地使用检出目录，用 **Plugins → Add plugin** 安装它的绝对路径；改动 `client.js` 后需要重新安装插件包，界面才会加载新文件。仓库结构：

- `index.js` — Host 半边：密钥解析、守护进程调用、20 秒列表缓存、只服务本机界面的路由；
- `client.js` — Client 半边：侧边栏行、图标、页面以及英文/俄文标签字典；
- `docs/DETAIL.md`、`docs/DETAIL.ru.md`、`docs/DETAIL.zh.md`、`docs/preview.svg` — 详情页及其唯一的插图；
- `locale/` — 插件管理器使用的标题与描述；
- `cordis.patch.yml`、`icon.svg`、`assets/icon-180.png` — 插件包封装。

## 许可

MIT © 2026 maxisoft-git
