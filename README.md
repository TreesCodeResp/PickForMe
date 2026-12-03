# Pick For Me · 加权轮盘决策

多人选择困难时的决策工具：每个人给候选选项打 0–100 分，分数汇总成概率，轮盘按概率抽取最终结果。

纯前端应用，数据只在浏览器本地处理，无需后端，可直接部署到 GitHub Pages。

## 工作流程

1. 在腾讯文档创建收集表：每个候选选项一列，分值 0–100，无需填写姓名。
2. 收齐打分后，从腾讯文档导出 CSV。每行代表一个人的打分，页面按匿名处理。
3. 在本页面上传 CSV 或直接粘贴内容，页面实时计算每个选项的总分与抽中概率。
4. 点击「开始抽取」，轮盘按概率旋转并给出结果。

概率计算规则：`某选项概率 = 该选项所有人分数之和 ÷ 所有选项分数总和`。

## 本地开发

```bash
npm install
npm run dev
```

构建：

```bash
npm run build
```

产物在 `dist/`。

## 部署到 GitHub Pages

项目使用相对路径（`base: "./"`），可部署在仓库子路径下。

方式一：GitHub Actions 自动部署

在仓库创建 `.github/workflows/deploy.yml`：

```yaml
name: Deploy
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
      - uses: actions/deploy-pages@v4
```

然后在仓库 Settings → Pages → Build and deployment 中把 Source 设为 GitHub Actions，推送到 `main` 即可。

方式二：手动部署

构建后将 `dist/` 内容推送到 `gh-pages` 分支，在 Settings → Pages 中把 Source 设为该分支。

## CSV 格式

支持两种格式，页面自动识别。

**简洁格式**（表头每列一个选项）

```csv
火锅,烤肉,日料
90,70,60
80,85,50
60,75,95
```

**问卷导出格式**（腾讯问卷 / 收集表）

表头含冒号的列会被识别为打分列，冒号后的文字作为选项名，其余列（编号、时间、IP、UA、地理位置等）自动忽略：

```csv
"编号","1.请为以下游戏分配偏好度分值:LOLM","1.请为以下游戏分配偏好度分值:和平精英","1.请为以下游戏分配偏好度分值:蛋仔派对","IP"
"1","17","45","61","120************"
```

页面会显示清洗后的简洁 CSV，可一键复制。原始数据不会上传，全部在浏览器本地处理。

**只统计当天**：如果导出数据里含「结束答题时间 / 开始答题时间」列，页面默认只统计浏览器当天提交的答卷，自动跳过旧答卷（面板会显示纳入/跳过数量）。关闭「只统计今天的答卷」开关即可查看全部历史数据。

- 每一行是一个人的打分，全程匿名，不需要姓名。
- 单元格填 0–100 的分数；空值按 0 处理，超出范围会被截断到 0–100。
- 支持 UTF-8 BOM、引号包裹字段和 CRLF 换行。

## 手机上导入

iOS / 微信内置浏览器对 `.csv` 文件选择支持不好，可能选不到文件。推荐改用粘贴：在问卷结果页长按表格 → 全选复制 → 粘贴到页面输入框，效果与上传 CSV 完全一样，且数据不离开手机。
若用「选择文件」，页面不限制文件类型（避免手机过滤器把 CSV 隐藏），由代码校验是否为 CSV。
