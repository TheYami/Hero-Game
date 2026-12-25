// รูปไอคอนของสวมใส่: ถ่ายจากโมเดลจริงครั้งเดียวตอนโหลด
import * as THREE from 'three'
import { ITEMS, WARDROBE } from './gear.ts'
import { OUTFITS } from './outfit.ts'
import type { Player } from './player.ts'

const SIZE = 176, LAYER = 5
export function shootItems(renderer: THREE.WebGLRenderer, hero: Player, env: THREE.Texture, home: THREE.Object3D, all = false, extra: Record<string, [THREE.Object3D, number]> = {}): Record<string, string> {
  const out: Record<string, string> = {}, sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .05, 50), key = new THREE.DirectionalLight(0xfff0dc, 3), back = new THREE.DirectionalLight(0x9ab4ff, 2.4), sky = new THREE.HemisphereLight(0xdfe4ff, 0x5a4a60, 1.5)
  sc.environment = env; sc.environmentIntensity = .9; key.position.set(2, 3, 4); back.position.set(-3, 2, -3); sc.add(key, back, sky); for (const l of [key, back, sky]) l.layers.enable(LAYER); cam.layers.set(LAYER)
  renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false)
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const x = c.getContext('2d')!
  const shoot = (id: string, meshes: THREE.Object3D[], dir: THREE.Vector3, zoom = 1, accent = ITEMS[id]?.accent) => {
    sc.background = new THREE.Color(accent).lerp(new THREE.Color(0x0c081c), .93); sc.updateMatrixWorld(true)
    const box = new THREE.Box3(); for (const m of meshes) { m.layers.set(LAYER); box.union(new THREE.Box3().setFromObject(m, true)) }
    const at = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2; cam.position.copy(at).addScaledVector(dir.clone().normalize(), r / Math.sin(cam.fov * Math.PI / 360) * .82 / zoom); cam.lookAt(at)
    renderer.render(sc, cam); x.drawImage(renderer.domElement, 0, 0); out[id] = c.toDataURL('image/png'); for (const m of meshes) m.layers.set(0)
  }
  hero.root.position.set(0, 0, 0); hero.root.rotation.y = 0; sc.add(hero.root, hero.cape.mesh)
  for (const o of Object.values(all ? WARDROBE : OUTFITS)) {
    hero.wear({ helm: o, armor: o, cape: o }); hero.stillPose(); const parts = hero.parts()
    shoot(`${o.id}.helm`, parts.helm, new THREE.Vector3(.55, .22, 1), 1.12); shoot(`${o.id}.armor`, parts.armor, new THREE.Vector3(.45, .12, 1), 1.15); shoot(`${o.id}.cape`, [hero.cape.mesh], new THREE.Vector3(-.5, .12, -1), 1.1)
  }
  for (const it of Object.values(ITEMS)) if (it.weapon && (all || it.id !== 'dawnblade')) {
    hero.wearSet(it.id === 'greatsword' ? OUTFITS.holy : it.id === 'slimeHammer' ? OUTFITS.slime : it.id === 'harpoon' ? OUTFITS.tide : it.id === 'emberStaff' ? OUTFITS.ember : OUTFITS.wanderer); const g = new THREE.Group(), list: THREE.Object3D[] = []
    it.weapon.show.forEach((n, i) => { const m = hero.root.getObjectByName(n)!.clone(true); m.traverse(x => { x.visible = true }); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); const h = new THREE.Group(); h.add(m); if (i) h.position.set(.28, .42, -.3); else { h.rotation.z = n === 'SlimeWhip' ? -.3 : -.72 } g.add(h) })
    sc.add(g); g.traverse(m => { if ((m as THREE.Mesh).isMesh) list.push(m) }); shoot(it.id, list, new THREE.Vector3(.12, .08, 1), 1.02); g.removeFromParent()
  }
  for (const [id, [o, c]] of Object.entries(extra)) { const list: THREE.Object3D[] = []; o.traverse(m => { if ((m as THREE.Mesh).isMesh) list.push(m) }); sc.add(o); shoot(id, list, new THREE.Vector3(.35, .2, 1), 1, c); o.removeFromParent() }
  home.add(hero.root, hero.cape.mesh); return out
}
