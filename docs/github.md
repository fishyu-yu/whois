# GitHub 仓库设置

[返回 README](../README.md)

[fishyu-yu/whois][repo] 的常规设置记录于 **2026-10-05**，
About 简介与 Topics 更新于 **2026-12-13**。后续调整以 GitHub 页面为准。

## 常规设置（2026-10-05）

| 项目 | 状态 |
| --- | --- |
| 仓库 | `fishyu-yu/whois`，公开仓库 |
| 默认分支 | `master` |
| Website | `https://whois.f1shyu.com` |
| GitHub Pages | 未启用；Source 为 Deploy from a branch，Branch 为 None |
| Issues / Pull requests | 已启用 |
| Wiki / Projects | 已启用 |
| Discussions | 未启用 |
| Releases | 检查时尚未发布 Release |

README 的在线入口沿用现有 Website。
该地址是仓库配置的网站入口，不能据此判断其托管平台或当前可用性。
本项目需要运行服务端查询 API，GitHub Pages 的静态托管不能直接运行应用。

## 首页简介与 Topics

About 简介：

> Whale Whois：可自托管的 WHOIS / RDAP 查询工具，支持域名、IPv4/IPv6、CIDR 和 ASN。
> 提供注册商参考价、HTTP API 和 PNG、JSON、CSV 导出。

Website：<https://whois.f1shyu.com>

Topics：

```text
asn, cidr, domain-lookup, domain-pricing, idn, ip-lookup, ipv4,
ipv6, nextjs, rdap, self-hosted, typescript, whois
```

About、Website 和 Topics 由 GitHub 仓库设置管理，修改 README 不会同步更新这些字段。

## 仓库文档与协作入口

仓库首页、问题表单与 PR 模板对应以下文件：

| 文件 | 用途 |
| --- | --- |
| [`README.md`](../README.md) | 项目首页、在线入口、功能、快速开始和文档导航 |
| [`api.md`](api.md) | 查询参数、数据源与响应约定 |
| [`deployment.md`](deployment.md) | Node.js 自行托管与 EdgeOne 上线检查 |
| [`development.md`](development.md) | 自动化测试、实网验证与代码导航 |
| [`CONTRIBUTING.md`](../CONTRIBUTING.md) | 开发与贡献流程 |
| [问题表单](../.github/ISSUE_TEMPLATE/bug_report.yml) | 查询、解析、页面和部署异常 |
| [功能表单](../.github/ISSUE_TEMPLATE/feature_request.yml) | 使用场景与功能建议 |
| [Issue 配置](../.github/ISSUE_TEMPLATE/config.yml) | 保留空白 Issue，提供文档入口 |
| [PR 模板](../.github/pull_request_template.md) | 行为变化、验证结果和样例说明 |

默认分支 `master` 中的这些文件用于 GitHub 首页与新建 Issue / PR 的默认内容。
更新时需将文档与模板同步到默认分支；修改本地文件不会直接更新 GitHub README。
模板不依赖额外标签、指派人或 Discussions 设置。

## 分支与部署

`master` 是默认分支。生产站点由 EdgeOne 托管；核对实际部署的提交和
查询结果时，请使用 [部署指南](deployment.md) 中的上线检查。
GitHub Website、默认分支和 Pages 开关均不能证明生产部署已更新。

[repo]: https://github.com/fishyu-yu/whois
