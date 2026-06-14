Component({
  properties: {
    visible: { type: Boolean, value: false },
    title:   { type: String,  value: '' },
  },

  methods: {
    onClose() {
      this.triggerEvent('close')
    },
    onMaskTap() {
      this.triggerEvent('close')
    },
    onCardTap() {
      // stops tap propagating to mask so modal stays open when card is tapped
    },
  },
})
