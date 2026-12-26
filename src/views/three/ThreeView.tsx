import { Edges, Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { FrontSide, PerspectiveCamera, Shape, Vector2, type Group } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { sweepSceneDoor } from '../../domain/checks/doorSwing'
import type { CheckResult } from '../../domain/checks/types'
import type { Scene, SceneDoor } from '../../domain/scene/types'
import type { Units } from '../../domain/units'
import type { CameraPose, CameraPreset } from './cameras'
import { doorLeafPose, stepAngle } from './door'
import { prefersReducedMotion } from './env'
import { useCameraPose } from './useCameraPose'
import { dimensionLabels } from './labels'
import { floorShape, openingFrames, sceneMeshes, wallPlanes, type MeshSpec, type Tone } from './meshes'
import { DoorLeafDetail } from './models/doorLeaf'
import { ItemModel } from './models/ItemModel'
import { statusOverlay, STATUS_COLOURS, type ModelKind } from './models/modelFor'
import { WindowFrame } from './models/windowFrame'
import { M } from './space'

const GRAPHITE = '#2b3036'
const TONE_COLOURS: Record<Tone, string> = {
  furniture: '#d9d4c7',
  rug: '#c9c2b2',
  'wall-item': '#8d949b',
  feature: '#8d949b',
  desk: '#a68a64',
  leg: '#5b636c',
  computer: '#3a4048',
  screen: '#1e2226',
  stand: '#5b636c',
  chair: '#6f7780',
}
const DOOR_THICKNESS = 0.04

function BoxMesh({ spec }: { spec: MeshSpec }) {
  return (
    <mesh position={spec.position} rotation={[0, spec.rotationY, 0]}>
      <boxGeometry args={spec.size} />
      <meshStandardMaterial color={spec.status && spec.status !== 'pass' ? STATUS_COLOURS[spec.status] : TONE_COLOURS[spec.tone]} />
      <Edges color={GRAPHITE} />
    </mesh>
  )
}

function ModelMesh({ spec, model }: { spec: MeshSpec; model: ModelKind }) {
  const [x, y, z] = spec.position
  const overlay = statusOverlay(spec.status)
  return (
    <>
      <group position={[x, y - spec.size[1] / 2, z]} rotation={[0, spec.modelRotationY, 0]} scale={M}>
        <ItemModel kind={model} size={spec.color ? { ...spec.sizeCm, color: spec.color } : spec.sizeCm} arm={spec.arm} />
      </group>
      {overlay && (
        <mesh position={spec.position} rotation={[0, spec.rotationY, 0]}>
          <boxGeometry args={spec.size} />
          <meshStandardMaterial color={overlay.color} transparent opacity={overlay.opacity} depthWrite={false} />
          <Edges color={overlay.color} />
        </mesh>
      )}
    </>
  )
}

function CameraRig({ pose }: { pose: CameraPose }) {
  const controls = useRef<OrbitControlsImpl>(null)
  useEffect(() => {
    const c = controls.current
    if (!c) {
      return
    }
    c.object.position.set(...pose.position)
    if (c.object instanceof PerspectiveCamera) {
      c.object.fov = pose.fov
      c.object.updateProjectionMatrix()
    }
    c.target.set(...pose.target)
    c.update()
  }, [pose])
  return <OrbitControls ref={controls} makeDefault enableDamping={false} enableZoom={!pose.lookAround} enablePan={!pose.lookAround} />
}

function DoorLeaf({ door, target }: { door: SceneDoor; target: number }) {
  const group = useRef<Group>(null)
  const angle = useRef(0)
  const reduced = useMemo(() => prefersReducedMotion(), [])
  const pose = doorLeafPose(door, 0)
  useFrame(({ invalidate }, dt) => {
    angle.current = stepAngle(angle.current, target, dt, reduced)
    if (group.current) {
      group.current.rotation.y = doorLeafPose(door, angle.current).rotationY
    }
    if (angle.current !== target) {
      invalidate()
    }
  })
  return (
    <group ref={group} position={pose.hinge} rotation={[0, pose.rotationY, 0]}>
      <group scale={M}>
        <DoorLeafDetail w={pose.width / M} h={pose.height / M} t={DOOR_THICKNESS / M} />
      </group>
    </group>
  )
}

interface ThreeViewProps {
  scene: Scene
  checks: CheckResult[]
  units: Units
  preset: CameraPreset
  /** Bumped each time a preset button is pressed. */
  request: number
}

export default function ThreeView({ scene, checks, units, preset, request }: ThreeViewProps) {
  const meshes = useMemo(() => sceneMeshes(scene, checks), [scene, checks])
  const walls = useMemo(() => wallPlanes(scene), [scene])
  const frames = useMemo(() => openingFrames(scene), [scene])
  const floor = useMemo(() => new Shape(floorShape(scene).map((p) => new Vector2(p.x, p.y))), [scene])
  const pose = useCameraPose(scene, preset, request)
  const doors = useMemo(() => scene.doors.map((d) => ({ door: d, target: sweepSceneDoor(scene, d).maxAngle })), [scene])
  const labels = dimensionLabels(scene, units)
  // drei types `portal` as a non-null ref; the div is attached before any label mounts.
  const overlay = useRef<HTMLDivElement>(null!)
  if (!pose) {
    return null
  }
  // Labels mount into our own div: drei's default target changes after mount and leaves a label empty.
  return (
    <div className="three-stage" ref={overlay}>
    <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: pose.position, fov: pose.fov, near: 0.05, far: 100 }}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[4, 6, 5]} intensity={1.4} />
      <CameraRig pose={pose} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <shapeGeometry args={[floor]} />
        <meshStandardMaterial color={scene.room.floorColor ?? '#f4f2ec'} />
      </mesh>
      {walls.map((w) => (
        <mesh key={w.id} position={w.position} rotation={[0, w.rotationY, 0]}>
          <planeGeometry args={w.size} />
          <meshStandardMaterial color={scene.room.wallColor ?? '#eceae3'} side={FrontSide} />
        </mesh>
      ))}
      {meshes.map((m) => (m.model ? <ModelMesh key={m.id} spec={m} model={m.model} /> : <BoxMesh key={m.id} spec={m} />))}
      {doors.map(({ door, target }) => (
        <DoorLeaf key={door.id} door={door} target={target} />
      ))}
      {frames.map((f) => (
        <group key={f.id} position={f.position} rotation={[0, f.rotationY, 0]} scale={M}>
          <WindowFrame w={f.sizeCm.w} h={f.sizeCm.h} patio={f.kind === 'patio'} />
        </group>
      ))}
      {labels.map((l) => (
        <Html key={l.id} position={l.position} center portal={overlay} className="three-label" aria-hidden="true">
          {l.text}
        </Html>
      ))}
    </Canvas>
    </div>
  )
}
