# 九顺 - 餐盒报价与成本管控

前端：React + Vite（PWA，数据存于本地 IndexedDB，离线可用）
后端：PocketBase（单文件，同时托管前端页面 + `/api`）

## 本地开发

```bash
npm run dev       # 只启动前端  http://localhost:5173
npm run dev:all   # 同时启动 PocketBase(:8090) + 前端
npm test
```

## 部署到云服务器（Ubuntu/Debian）

1. **首次初始化**（只做一次）：
   ```bash
   scp deploy/server-setup.sh root@服务器IP:/root/
   ssh root@服务器IP "bash /root/server-setup.sh 管理员邮箱 管理员密码"
   ```
   并在云控制台防火墙/安全组放行 **80** 端口。

2. **配置发布目标**：项目根目录新建 `.deploy.env`（已被 git 忽略）：
   ```
   DEPLOY_HOST=root@服务器IP
   ```

3. **每次发布**：`npm run deploy`
4. **备份数据库**：`npm run backup`（保存到 `backups/`）

访问：`http://服务器IP`，后台管理：`http://服务器IP/_/`
