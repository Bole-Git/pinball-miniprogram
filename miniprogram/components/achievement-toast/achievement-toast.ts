Component({
  data: {
    visible: false,
    title:   '',
    desc:    '',
  },

  methods: {
    show(achievement: { title: string; desc: string }) {
      this.setData({ visible: true, title: achievement.title, desc: achievement.desc })
      setTimeout(() => this.setData({ visible: false }), 2000)
    },
  },
})
