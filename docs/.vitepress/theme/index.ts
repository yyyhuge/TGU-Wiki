import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import PageMeta from './components/PageMeta.vue'
import GpaCalculator from './components/GpaCalculator.vue'
import BackToTop from './components/BackToTop.vue'
import './custom.css'

export default {
  extends: DefaultTheme,

  enhanceApp({ app }) {
    // 正文里的 <GpaCalculator /> 需要显式注册，否则会渲染成未解析的自定义标签
    app.component('GpaCalculator', GpaCalculator)
  },

  /**
   * 在正文顶部插入「来源 / 核实状态 / 过期提示」，全站浮动回到顶部按钮。
   * 组件只在有 frontmatter.title 的内容页渲染，首页会自动跳过。
   */
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'doc-before': () => h(PageMeta),
      'layout-bottom': () => h(BackToTop)
    })
} satisfies Theme
