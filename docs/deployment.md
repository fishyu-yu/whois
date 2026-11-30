# 部署指南

[返回 README](../README.md)

Whale Whois 包含动态查询 API，需要 Node.js 运行时。生产站点使用 EdgeOne；
自行托管可使用下列 Node.js 命令。纯静态托管（如 GitHub Pages）不能运行查询 API。

## Node.js 部署

要求 Node.js 22 或更新版本，推荐使用 `.nvmrc` 指定的 Node.js 24。
在项目根目录安装锁定依赖，完成检查后构建并启动：

```bash
npm ci
npm test
npm run lint:all
npm run build
npm run typecheck
npm start
```

先构建再检查类型，因为 Next.js 会生成类型文件。
`npm start` 默认监听 3000 端口，可通过 `npm start -- -p 3001` 更改。
默认查询功能无需 `.env`、API Key、数据库或系统 `whois` 命令。

自行托管时使用进程管理器保持服务运行，并通过反向代理提供 HTTPS。
更新版本后重新安装依赖、构建并重启服务。

## EdgeOne 生产站点

仓库以 `master` 为主分支，生产入口为 <https://whois.f1shyu.com>。
发布时在 EdgeOne 核对部署的提交与构建日志，不能仅凭推送成功判断已上线。

缓存策略应区分资源：`/_next/static/` 的带哈希文件可长期缓存；
`/sw.js` 和 `/manifest.json` 需重新验证，`/api/` 响应不应被 CDN 缓存。
反向代理或 CDN 不应覆盖应用设置的这些响应头。

## 出站网络与上游限制

在实际部署环境中确认：

- 能访问 IANA 引导表及各注册机构的 HTTP/HTTPS 服务。
- 展示注册商参考价需允许 HTTPS 访问 `www.nazhumi.com`。该来源不可用时只影响报价，不影响注册信息。
- 允许 TCP 43 出站，`.cn` 等 WHOIS 查询及 RDAP 回退依赖该连接。
- 单次 HTTP 请求超时为 10 秒，单次 TCP WHOIS 为 12 秒。
  回退或转介可能产生多次请求，平台总请求时限应留足余量。
- WHOIS 响应上限为 1 MiB；网络资源 RDAP 响应上限为 2 MiB。
- `.es` WHOIS 需要按 [Dominios.es 说明][es-whois]申请出站 IP 授权。

| 后缀 | 项目处理与部署要求 |
| --- | --- |
| `.cn` | CNNIC WHOIS，需要 TCP 43 出站 |
| `.jp` | JPRS 英文查询格式，解析对应字段 |
| `.tw` | 使用域名服务器 `whois.twnic.net.tw` |
| `.es` | 需授权部署服务器的出站 IP |

国别 WHOIS 地址来自本地映射，未收录后缀会尝试通过 IANA 查找。
域名 RDAP 明确返回未注册时直接返回 404；网络查询的自动模式遇到
RDAP 404 会再通过 WHOIS 核实。注册商补充失败时保留有效注册局记录。
查询结果字段与可用性受上游服务影响，不能仅凭页面能打开判断查询正常。

## 部署后验证

确认托管平台报告部署成功后，在另一终端针对实际入口分别验证 WHOIS 和 RDAP：

```bash
npm run test:live -- --base https://your-host.example
npm run test:networks -- --base https://your-host.example
```

这两个脚本会访问真实注册局，任一检查失败时返回非零退出码。
建议结合错误原因检查网络、上游限流和 `.es` 授权情况。
完整命令、报告路径与自动化测试说明见 [开发与测试](development.md)。
历史记录见 [国别域名报告](cctld-verification.md)和
[IP / ASN 报告](network-verification.md)，结果以各报告日期为准。

[es-whois]: https://www.dominios.es/es/sobre-dominios/valores-anadidos/whois-43
