# 字习 · hanzi-spec 汉字查询 Demo

一个使用 Vue 3、TypeScript、SCSS、Vite 和本地 `hanzi-spec` 包构建的汉字学习小工具。

## 功能

- 查询单个汉字的带调拼音、笔画数、部首、结构和释义
- 展示完整笔顺序号
- 播放笔顺动画，或点击「逐笔演示」逐画查看
- 使用浏览器语音合成朗读汉字
- 内置「永、爱、春、学、龙」快捷示例，适配移动端

## 本地运行

```bash
npm install
npm run dev
```

构建生产版本：

```bash
npm run build
npm run preview
```

## 自动部署

推送到 `master` 分支后，GitHub Actions 会自动执行类型检查、生产构建，并将 `dist` 发布到：

<https://jianxiujiucan.cn/hanzi-spec-demo/>

也可以在 GitHub 仓库的 **Actions → Build and deploy → Run workflow** 中手动触发部署。

单独执行 TypeScript 类型检查：

```bash
npm run typecheck
```

## 调用示例

拼音、笔画、笔顺、部首、结构和释义统一使用 `hanzi-spec`：

```js
import { getCharInfo } from 'hanzi-spec';

const info = await getCharInfo('永');
info.pinyin;      // ['yǒng']
info.strokeCount; // 5
info.radical;     // '丶'
info.structure;   // '独体结构'
```

