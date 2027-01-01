import { useEffect, useRef } from 'react'
import * as T from 'three'
import { SVGRenderer } from 'three/addons/renderers/SVGRenderer.js'
import { armPoints } from './math'
import { Move3d } from 'lucide-react'

type Joints = ReturnType<typeof armPoints>
export type Track = { frames: number[][]; purple: boolean }
function makeScene(host: HTMLDivElement, track?: Track) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true })
  const renderer = context
    ? new T.WebGLRenderer({ canvas, context, antialias: true, alpha: true })
    : new SVGRenderer()
  if (renderer instanceof T.WebGLRenderer) renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  else renderer.setClearColor(new T.Color('#0d1521'), 1)
  host.append(renderer.domElement)
  const camera = new T.OrthographicCamera(-80, 80, 52, -52, 1, 600)
  const scene = new T.Scene()
  const hemi = new T.HemisphereLight(0xe0f4ff, 0x3b4c6c, 1.65)
  const lamp = new T.DirectionalLight(0xffffff, 2.3)
  const rim = new T.DirectionalLight(0x34ffee, 1.4)
  lamp.position.set(40, 75, 85)
  rim.position.set(-60, 30, -40)
  scene.add(lamp, hemi, rim, new T.GridHelper(180, 18, 0x397186, 0x223446))
  const silver = new T.MeshPhongMaterial({ color: 0xcbd8ee, specular: 0x687584, shininess: 46 })
  const black = new T.MeshPhongMaterial({ color: 0x25394c, specular: 0x435364, shininess: 32 })
  const mint = new T.MeshBasicMaterial({ color: 0x46f5dd })
  const yAxis = new T.Vector3(0, 1, 0)
  function cyl(rt: number, rb: number, length: number, mat: T.Material, y = 0) {
    const mesh = new T.Mesh(new T.CylinderGeometry(rt, rb, length, context ? 48 : 16), mat)
    mesh.position.y = y
    scene.add(mesh)
    return mesh
  }
  cyl(11, 12, 2, black, 1)
  cyl(9, 11, 4, silver, 4)
  cyl(8.5, 8.5, 0.9, mint, 6.5)
  cyl(7, 8, 4, black, 9)
  const joints = [6, 5, 3.7].map((r) => [
    cyl(r, r, 1.9 * r, black),
    cyl(0.79 * r, 0.79 * r, 2 * r, mint),
    cyl(0.68 * r, 0.68 * r, 2.2 * r, black),
  ])
  const links = [35, 29].map((l, i) => [
    cyl(3.5 - i * 0.5, 4.3 - i * 0.5, l - 4, silver),
    cyl(4 - i * 0.5, 4.4 - i * 0.5, 2, black),
  ])
  const claw = new T.Group()
  function box(w: number, h: number, d: number, x: number, y: number, mat: T.Material) {
    const part = new T.Mesh(new T.BoxGeometry(w, h, d), mat)
    part.position.set(x, y, 0)
    claw.add(part)
  }
  box(10, 2.5, 4.2, 0, -4.3, black)
  box(5, 0.55, 4.3, 0, -4.3, mint)
  const fingers: T.Object3D[] = []
  for (const sign of [-1, 1]) {
    box(1.45, 5, 2.5, sign * 3.7, -7.8, silver)
    box(1.7, 2.5, 2.6, sign * 3.5, -10, black)
    fingers.push(...claw.children.slice(-2))
  }
  scene.add(claw)
  const axis = new T.AxesHelper(16)
  axis.scale.z = -1
  axis.setColors(0xff7676, 0x61adff, 0x5ef3b2)
  axis.position.set(-32, 0.1, 30)
  scene.add(axis)
  const point = new T.Mesh(new T.SphereGeometry(2, 12, 8), mint)
  const down = new T.Line(
    new T.BufferGeometry(),
    new T.LineDashedMaterial({ color: 0x54d9d3, dashSize: 1, gapSize: 1 }),
  )
  scene.add(point, down)
  const objects: T.Mesh[] = []
  if (track) {
    axis.visible = false
    for (const [i, color] of [0x42f2cf, 0xb48aff].entries()) {
      const cube = new T.Mesh(new T.BoxGeometry(6, 6, 6), new T.MeshPhongMaterial({ color, shininess: 38 }))
      cube.position.set(44, 3, i ? -19 : 19)
      scene.add(cube)
      objects.push(cube)
      const edge = new T.LineSegments(
        new T.EdgesGeometry(cube.geometry),
        new T.LineBasicMaterial({ color: 0xecffff, transparent: true, opacity: 0.55 }),
      )
      cube.add(edge)
      const ring = new T.Mesh(
        new T.RingGeometry(6, 6.65, 48),
        new T.MeshBasicMaterial({
          color,
          opacity: i === Number(track.purple) ? 1 : 0.3,
          transparent: true,
          side: T.DoubleSide,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.set(44, 0.12, i ? -19 : 19)
      scene.add(ring)
    }
    const nodes = track.frames
      .map(([x, y, z]) => new T.Vector3(x, z, -y))
      .filter((v, i, a) => !i || v.distanceTo(a[i - 1]) > 0.005)
    const cyan = track.purple ? 0xbb9bff : 0x57ffeb
    const curve = new T.CatmullRomCurve3(nodes)
    const tube = new T.Mesh(
      new T.TubeGeometry(curve, 72, 0.27, 7, false),
      new T.MeshBasicMaterial({ color: cyan }),
    )
    scene.add(tube)
    for (const pt of curve.getSpacedPoints(14)) {
      const marker = new T.Mesh(
        new T.SphereGeometry(0.55, 8, 6),
        new T.MeshBasicMaterial({ color: 0xd6fff9 }),
      )
      marker.position.copy(pt)
      scene.add(marker)
    }
  }
  let az = track ? -0.64 : 0.41,
    elev = 0.36
  function render() {
    const ratio = host.clientWidth / Math.max(host.clientHeight, 1)
    const s = track ? Math.max(34, 46 / ratio) : Math.max(52, 78 / ratio)
    camera.left = -s * ratio
    camera.right = s * ratio
    camera.top = s
    camera.bottom = -s
    camera.updateProjectionMatrix()
    const target = track ? new T.Vector3(23, 21, 0) : new T.Vector3(12, 28, 0)
    camera.position
      .set(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev))
      .multiplyScalar(190)
      .add(target)
    camera.lookAt(target)
    renderer.render(scene, camera)
  }
  const size = new ResizeObserver(() => {
    renderer.setSize(host.clientWidth, host.clientHeight)
    render()
  })
  size.observe(host)
  let start: number[] = []
  host.onpointerdown = (e) => {
    start = [e.clientX, e.clientY, az, elev]
    host.setPointerCapture(e.pointerId)
  }
  host.onpointermove = (e) => {
    if (!host.hasPointerCapture(e.pointerId)) return
    az = start[2] - (e.clientX - start[0]) * 0.01
    elev = T.MathUtils.clamp(start[3] + (e.clientY - start[1]) * 0.01, 0.05, 1.42)
    render()
  }
  return {
    update(pts: Joints, yaw: number, frame = 0) {
      const nodes = pts.map(([x, y, z]) => new T.Vector3(x, z, -y))
      const side = new T.Vector3(Math.sin((yaw * Math.PI) / 180), 0, Math.cos((yaw * Math.PI) / 180))
      joints.forEach((joint, i) =>
        joint.forEach((m) => {
          m.position.copy(nodes[i])
          m.quaternion.setFromUnitVectors(yAxis, side)
        }),
      )
      links.forEach((pair, i) =>
        pair.forEach((m, k) => {
          m.position.lerpVectors(nodes[i], nodes[i + 1], k === 0 ? 0.5 : 0.25)
          m.quaternion.setFromUnitVectors(yAxis, nodes[i + 1].clone().sub(nodes[i]).normalize())
        }),
      )
      claw.position.copy(nodes[2])
      claw.rotation.y = (yaw * Math.PI) / 180
      if (track) {
        const [x, y, z, gap] = track.frames[frame]
        fingers.forEach((f, i) => {
          f.position.x = (i < 2 ? -1 : 1) * (4.65 + 2 * gap)
        })
        const cube = objects[Number(track.purple)]
        cube.position.set(44, 3, track.purple ? -19 : 19)
        if (gap < 0.01) cube.position.set(x, z, -y)
      }
      point.position.copy(nodes[2])
      point.position.y = 0
      down.geometry.dispose()
      down.geometry = new T.BufferGeometry().setFromPoints([nodes[2], point.position])
      down.computeLineDistances()
      render()
    },
    dispose() {
      size.disconnect()
      host.onpointerdown = null
      host.onpointermove = null
      scene.traverse((m) => {
        if (m instanceof T.Mesh || m instanceof T.Line) {
          m.geometry.dispose()
          for (const mat of [m.material].flat()) mat.dispose()
        }
      })
      if (renderer instanceof T.WebGLRenderer) renderer.dispose()
      renderer.domElement.remove()
    },
  }
}

export default function Arm({
  angles,
  track,
  frame = 0,
}: {
  angles: number[]
  track?: Track
  frame?: number
}) {
  const host = useRef<HTMLDivElement>(null)
  const model = useRef<ReturnType<typeof makeScene> | null>(null)
  useEffect(() => {
    model.current = makeScene(host.current!, track)
    return () => model.current?.dispose()
  }, [track])
  useEffect(
    () => model.current!.update(armPoints(angles[0], angles[1], angles[2]), angles[0], frame),
    [angles, frame, track],
  )
  return (
    <div className="armStage">
      <div ref={host} className="armHost" role="img" aria-label="三维连杆运动学模型" />
      <small>
        <Move3d size={16} />
        拖动旋转视角
      </small>
    </div>
  )
}
