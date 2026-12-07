import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import PageMeta from './components/PageMeta.vue'
import './custom.css'

export default {
  extends: DefaultTheme,

  /**
   * 在正文顶部插入「来源 / 核实状态 / 过期提示」。
   * 组件只在有 frontmatter.title 的内容页渲染，首页会自动跳过。
   */
  Layout: () =>
    h(DefaultTheme.Layout, null, {
      'doc-before': () => h(PageMeta)
    })
} satisfies Theme
