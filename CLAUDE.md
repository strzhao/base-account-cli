## 沟通原则

- 通过英文思考，但总是通过中文回复

## 项目信息

- 包名: @stringzhao/base-account-cli
- bin 名: ba
- 运行时: Node >= 22, ESM
- 构建: tsup
- 服务端: https://user.stringzhao.life (base-account)

## 代码风格

- TypeScript strict, 2 空格缩进
- 提交规范: Conventional Commits

## 架构

- **核心原则：CLI 是薄执行器，业务命令全部通过后端 manifest 动态获取，严禁硬编码**
- 命令通过 GET /api/cli/manifest 拉取，后端新增/修改命令时 CLI 无需发版
- 仅 login、config 等引导命令允许硬编码（认证前必须可用的最小集）
- 新增 CLI 功能时，在后端 manifest 中注册即可，不要在 CLI 侧添加硬编码命令
- 认证支持 API Key (ba_k_ 前缀) 和 JWT (email+code 登录)
- 凭证存储在 ~/.ba/credentials.json
