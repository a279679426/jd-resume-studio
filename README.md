# AI 简历生成器 · 岗位定制台

**简体中文** · [English](README.en.md) · [项目详情](https://a279679426.github.io/jd-resume-studio.html)

## 拿到一张招聘截图，怎么挑出最匹配的经历，做成一页简历？

把岗位截图识别成文字，核对职位要求，再从自己的经历里找证据。边改边看单页排版，最后导出 Word，或用浏览器打印成 PDF。

### 把岗位要求和经历放在一起核对

例如岗位强调「数据分析」。先核对截图识别结果，再找到自己负责过的分析平台，写清做了什么、怎么验证。没有依据的数字留空。切换模板、查看篇幅，最后从右上角下载 Word。

![把岗位要求和经历放在一起核对](docs/resume.png)

### 先试排版，再选择是否接入 AI

示例资料可直接修改。启用截图识别需先运行 npm run setup:ocr 准备语言包。生成定制建议需在本地 .env.local 配置 DEEPSEEK_API_KEY 并重启。使用外部模型前，先去掉不必要的个人信息。

## 快速开始

Node.js 24 · http://127.0.0.1:11133

```sh
git clone https://github.com/a279679426/jd-resume-studio.git
cd jd-resume-studio
npm ci
npm test
npm start
```

已用模拟模型检查三阶段改写和固定字段保留，并用虚构履历导出、解包校验 Word 文档。未调用真实模型或识别真实招聘截图。
