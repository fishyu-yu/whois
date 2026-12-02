import { Component, createRef, type ReactNode } from 'react'
import { MOTION_EASE } from '@/lib/motion'

interface Props {
  expanded: boolean
  reduced: boolean
  children: ReactNode
}

/** 在布局提交前后测量同一节点，只移动位置，不缩放输入框或改动焦点。 */
export class SearchLayout extends Component<Props, object, number | null> {
  private wrapper = createRef<HTMLDivElement>()
  private travel?: Animation

  getSnapshotBeforeUpdate(previous: Props) {
    if (previous.expanded === this.props.expanded || this.props.reduced) return null
    return this.wrapper.current?.getBoundingClientRect().top ?? null
  }

  componentDidUpdate(_previous: Props, _state: object, previousTop: number | null) {
    if (this.props.reduced) {
      this.travel?.cancel()
      return
    }
    const wrapper = this.wrapper.current
    if (!wrapper || previousTop === null) return
    this.travel?.cancel()
    const distance = previousTop - wrapper.getBoundingClientRect().top
    if (Math.abs(distance) > 1) {
      this.travel = wrapper.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
        duration: 420,
        easing: `cubic-bezier(${MOTION_EASE.join(',')})`,
      })
    }
  }

  componentWillUnmount() {
    this.travel?.cancel()
  }

  render() {
    return <div className="shared-search" ref={this.wrapper}>{this.props.children}</div>
  }
}
