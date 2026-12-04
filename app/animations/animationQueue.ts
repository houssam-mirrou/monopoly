import type { VisualGameEvent } from '~/types/game'

export class AnimationQueue {
  private queue: VisualGameEvent[] = []
  private seenIds = new Set<string>()
  private maxSeenHistory = 300

  public seedSeen(events: VisualGameEvent[] | undefined): void {
    if (!events) return
    for (const ev of events) {
      this.seenIds.add(ev.eventId)
    }
  }

  public enqueue(events: VisualGameEvent[] | undefined): VisualGameEvent[] {
    if (!events || events.length === 0) return []
    const added: VisualGameEvent[] = []
    for (const ev of events) {
      if (!this.seenIds.has(ev.eventId)) {
        this.seenIds.add(ev.eventId)
        this.queue.push(ev)
        added.push(ev)
      }
    }
    if (this.seenIds.size > this.maxSeenHistory) {
      const keep = Array.from(this.seenIds).slice(-150)
      this.seenIds = new Set(keep)
    }
    return added
  }

  public peekAll(): readonly VisualGameEvent[] {
    return this.queue
  }

  public shift(): VisualGameEvent | undefined {
    return this.queue.shift()
  }

  public get length(): number {
    return this.queue.length
  }

  public clear(): void {
    this.queue = []
  }

  public reset(): void {
    this.queue = []
    this.seenIds.clear()
  }
}
