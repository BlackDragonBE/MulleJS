import Phaser from 'phaser'
import { lowMemory, loadPack } from './memory'

// Loads atlas packs before the scene that needs them starts, so that the scene starts at once.
// A scene that runs next to the game scenes owns a loader of its own; textures and sounds go into the global
// caches, where the loader of a game scene finds them and skips them.
//
// One pack loads at a time. Two loaders must not load the same pack at once (the second texture is refused), so
// game.mulle.goto() waits with claim() when its target needs the pack that is loading now.

class PrefetchScene extends Phaser.Scene {
  constructor () {
    super('prefetch')
    this.queue = []
    this.jobs = new Map() // pack -> job that waits or loads
    this.current = null
  }

  /** Queue a pack. Resolves when it has loaded. */
  request (pack, urgent = false) {
    let job = this.jobs.get(pack)
    if (!job) {
      job = { pack }
      job.done = new Promise(resolve => { job.resolve = resolve })
      this.jobs.set(pack, job)
    } else if (urgent && job !== this.current) {
      this.queue.splice(this.queue.indexOf(job), 1)
    } else {
      return job.done
    }
    if (urgent) this.queue.unshift(job)
    else this.queue.push(job)
    this.pump()
    return job.done
  }

  /** The packs of the scenes that are likely to come after `scene` (its `next` keys) */
  ahead (scene) {
    if (lowMemory) return
    for (const key of scene.next || []) {
      for (const pack of this.packsOf(key)) this.request(pack)
    }
  }

  /** Load all packs of a scene, before the others in the queue. For the time that a transition still shows. */
  fetch (key) {
    if (lowMemory) return Promise.resolve()
    return Promise.all(this.packsOf(key).reverse().map(pack => this.request(pack, true)))
  }

  /**
   * Call before the scene `key` starts at once. Its queued packs are left to the scene.
   * @return {Promise|null} To wait for, when one of its packs is loading now
   */
  claim (key) {
    let busy = null
    for (const pack of this.packsOf(key)) {
      const job = this.jobs.get(pack)
      if (!job) continue
      if (job === this.current) busy = job.done
      else {
        this.queue.splice(this.queue.indexOf(job), 1)
        this.jobs.delete(pack)
      }
    }
    return busy
  }

  packsOf (key) {
    const scene = this.game.scene.getScene(key)
    return scene?.packList ? scene.packList() : []
  }

  pump () {
    if (this.current || !this.queue.length || !this.load) return
    const job = this.current = this.queue.shift()
    this.load.once('complete', (loader, _done, failed) => {
      // With the pack file still cached, the scene would skip the pack and miss what failed here
      if (failed) this.cache.json.remove(job.pack)
      this.current = null
      this.jobs.delete(job.pack)
      job.resolve()
      this.pump()
    })
    loadPack(this.load, job.pack)
    this.load.start()
  }
}

export default PrefetchScene
