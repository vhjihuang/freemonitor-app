# 密码哈希曾使用 bcrypt

**状态：已被 [ARCHITECTURE-RULES 1.6 节](../ARCHITECTURE-RULES.md) 取代。** 密码哈希改由 better-auth 默认实现负责，算法为 scrypt。新实现不引入 argon2，也不继续使用 bcrypt。认证迁移完成后，bcrypt 实现删除。

密码哈希使用 bcrypt，代价因子取自环境变量，默认 10。低于 4 或高于 14 只记录警告。

实现见 `apps/backend/src/hashing/hashing.service.ts`。项目规则曾要求 argon2，该要求在 `b47e477` 删除，仓库始终无 argon2 引用。

后果：新代码沿用现有服务即可。若迁移到 argon2，需要重算全部密码哈希，或在登录时逐条升级。

迁移理由未记录，此处只记录偏差事实，不补写动机。

**考虑过的方案**

- 立即迁移 argon2：符合规则，但需要迁移脚本与兼容验证。
- 修改规则为 bcrypt：改动最小，但放弃规则原有的安全取向。

本文件只保留 bcrypt 存量的决策事实。
