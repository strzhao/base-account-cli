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

- CLI 命令通过 GET /api/cli/manifest 动态获取，不硬编码
- 认证支持 API Key (ba_k_ 前缀) 和 JWT (email+code 登录)
- 凭证存储在 ~/.ba/credentials.json
