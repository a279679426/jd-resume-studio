# 简历定制台

**简体中文** · [English](README.en.md) · [项目详情](https://a279679426.github.io/jd-resume-studio.html)

## 怎么从岗位截图提取 JD，挑出匹配的简历经历？

针对一个职位整理简历素材，将岗位截图识别、经历筛选、单页排版与 Word 导出拆成独立步骤。

```mermaid
flowchart LR
  A["岗位截图"] --> B["OCR 文本"] --> C["经历匹配"] --> D["单页简历"] --> E["Word 文件"]
```

## 先检查脚本

当前仓库缺少服务启动时导入的 `dist/resume-model.js` 和前端构建文件。可先用 Node.js 24 检查脚本语法。

```sh
node --check server.mjs
node --check scripts/recognize-jd.mjs
node --check scripts/generate-resume-v2.mjs
```

查看 `/api/parse-jd`、`/api/generate` 和 `/api/export-word` 三个处理函数。可以用一份虚构岗位需求追踪字段如何传到导出逻辑。

## 使用说明

补齐匹配的 `dist/` 后，按部署说明配置 `.env.local`、curl 和 OCR 数据，再运行 `npm ci`、`npm run setup:ocr`、`npm start`。语法检查不会加载缺失模块。

## 相关文件

[server.mjs](server.mjs) · [scripts/recognize-jd.mjs](scripts/recognize-jd.mjs) · [scripts/generate-resume-v2.mjs](scripts/generate-resume-v2.mjs) · [DEPLOY.md](DEPLOY.md)
