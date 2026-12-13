# Whale Whois · 域名与网络注册信息查询

[![Node.js 22+][node-badge]](package.json)
[![Next.js 15][next-badge]](package.json)
[![AGPL-3.0-only][license-badge]](LICENSE)

Whale Whois 是一个可自托管的中文 WHOIS / RDAP 查询工具。
输入域名、IP、CIDR 网段或 ASN，就能查看公开注册记录、核对数据来源并导出结果。
查询域名时，还能查看当前注册商的注册、续费和转入参考价。

**[在线查询][website] · [本地运行](#本地运行) · [API 文档](docs/api.md) ·
[部署指南](docs/deployment.md) · [反馈问题][issues]**

[![Whale Whois 深色首页：搜索框、注册商参考价、最近查询与导出示例](docs/images/home-dark.png)][website]

## 试一试

点击下表中的链接直接查询，或在页面按 `/`、`Ctrl+K`（macOS 为 `⌘K`）
聚焦搜索框，输入查询值后按回车。搜索框会自动识别类型，也接受 `/baidu.com` 这样的站内路径。
手机和桌面均可使用，默认深色主题，可切换为浅色。

| 查询类型 | 输入示例 | 实际查询对象 | 可以查看 |
| --- | --- | --- | --- |
| 域名 | `www.baidu.com` | [baidu.com][domain] | 注册商、状态、到期时间、DNS 服务器 |
| IPv4 | `8.8.8.8` | [8.8.8.8][ipv4] | 地址范围、网段和所属组织 |
| IPv6 | `2001:4860:4860::8888` | [2001:4860:4860::8888][ipv6] | 网络名称和注册机构 |
| CIDR 网段 | `8.8.8.9/24` | [8.8.8.0/24][cidr] | 覆盖该网段的分配记录 |
| 自治系统号 | `15169` 或 `as0015169` | [AS15169][asn] | ASN 范围和所属组织 |

- **域名**：自动将中文等国际化域名转为 Punycode，按公共后缀规则识别注册域名。
  例如，输入 `www.xx.edu.kg` 会提示将查询 `xx.edu.kg`；不能只输入 `edu.kg`。
- **网络资源**：支持 IPv4 和 IPv6 网段，覆盖 ARIN、RIPE NCC、APNIC、LACNIC
  和 AFRINIC 五大区域互联网注册机构。CIDR 会清除主机位，ASN 会统一为 `AS` 加数字。
  注册地区不代表 IP 实时位置，分配记录也不代表实时 BGP 路由。

## 阅读与保存结果

网页优先使用 RDAP，必要时回退到 TCP WHOIS。结果顶部会标明实际来源和查询时间。
可分别展开「全部查询字段」和「原始查询数据」核对细节，也可单独复制 DNS 服务器地址。
注册机构可能隐去联系人信息，实际字段以公开记录为准。

**注册商参考价**由 [Nazhumi](https://www.nazhumi.com/) 提供。
只有当前注册商和完整后缀（如 `co.uk`）都匹配时才显示对应标准价，保留原币种。
报价不是域名估值。报价请求失败时，可单独重试，不影响查看注册记录。

| 想做什么 | 操作 |
| --- | --- |
| 分享查询 | 复制地址栏链接。对方打开链接后会重新查询，不会看到你当时的快照。 |
| 保存图片 | 选择「导出图片」，在浏览器生成当前主题的 PNG，包含折叠的结构化字段，不含原始文本。 |
| 处理数据 | 下载 JSON 或 CSV，或点击「复制」获取原始查询数据。 |
| 再查一次 | 点击首页最近 3 条记录，或打开「查询历史」重新查询、逐条删除或清空。 |

历史记录仅保存在当前浏览器，最多 20 条，不跨设备同步。分享链接会公开查询值；
公开导出文件前，请检查其中是否包含联系人等个人信息。

## 本地运行

项目基于 Next.js 15、React 19、TypeScript 和 Tailwind CSS 4。
准备 Git、npm 和 Node.js 22 或更新版本，推荐使用 [.nvmrc](.nvmrc) 指定的 Node.js 24。
默认无需配置 `.env`、API Key、数据库或系统 `whois` 命令。

```bash
git clone https://github.com/fishyu-yu/whois.git
cd whois
npm ci
npm run dev
```

打开 <http://localhost:3000>。如需更换端口，使用 `npm run dev -- -p 3001`。

## HTTP API

`/api/whois` 支持 GET 和 POST。GET 使用 `q`，POST 使用 JSON 字段 `query`。
省略 `type` 和 `dataSource` 时，服务会自动识别查询类型并选择数据源。

```bash
curl -G 'http://localhost:3000/api/whois' --data-urlencode 'q=8.8.8.9/24'
```

```bash
curl 'http://localhost:3000/api/whois' \
  -H 'Content-Type: application/json' \
  -d '{"query":"baidu.com","type":"domain","dataSource":"auto"}'
```

成功时，`query` 是规范化后的查询值。上面的网段示例会返回 `8.8.8.0/24`。
读取 `data.parsed` 获取结构化字段，`data.dataSource` 获取实际来源，
`data.raw` 获取查询文本。域名报价由 `POST /api/pricing` 单独提供。
完整参数、原始 RDAP 数据、错误码和缓存规则见 [API 文档](docs/api.md)。

## 自行部署

在线站点 [whois.f1shyu.com][website] 使用 EdgeOne。
自行部署时，在安装依赖后构建并启动 Node.js 服务：

```bash
npm run build
npm start
```

本项目依赖服务端查询 API，不能仅用 GitHub Pages 等静态托管服务运行。
部署前请确认服务器允许以下出站连接：

- **HTTP/HTTPS**：访问 IANA 和注册机构的 RDAP 服务。
- **TCP 43**：用于 `.cn` 等 WHOIS 查询及协议回退。`.es` 还需注册局授权出站 IP。
- **HTTPS 至 `www.nazhumi.com`**：仅用于域名报价，不向该服务发送完整域名。

更多网络限制、缓存设置和上线检查见 [部署指南](docs/deployment.md)。

## 开发与贡献

欢迎通过 [Issues][issues] 反馈问题或提交 Pull Request。
请先阅读 [贡献指南](CONTRIBUTING.md)，提交样例时移除个人信息和凭据。

- [开发与测试](docs/development.md)：本地测试、浏览器回归、实网验证和代码导航。
- [国别域名验证报告](docs/cctld-verification.md) 和 [IP / ASN 验收报告](docs/network-verification.md)：
  结果仅对应报告标注的日期与环境，不保证上游服务始终可用。
- [GitHub 仓库设置](docs/github.md)：About、主题标签、默认分支与协作入口。

## 许可证

本项目使用 [AGPL-3.0-only](LICENSE)。第三方组件说明见 [第三方声明](THIRD_PARTY_NOTICES.md)。

[website]: https://whois.f1shyu.com
[domain]: https://whois.f1shyu.com/baidu.com
[ipv4]: https://whois.f1shyu.com/8.8.8.8
[ipv6]: https://whois.f1shyu.com/2001:4860:4860::8888
[cidr]: https://whois.f1shyu.com/8.8.8.0/24
[asn]: https://whois.f1shyu.com/AS15169
[issues]: https://github.com/fishyu-yu/whois/issues
[node-badge]: https://img.shields.io/badge/Node.js-%E2%89%A522-43853D?logo=node.js&logoColor=white
[next-badge]: https://img.shields.io/badge/Next.js-15-000000?logo=next.js&logoColor=white
[license-badge]: https://img.shields.io/badge/license-AGPL--3.0--only-blue
