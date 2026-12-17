from pathlib import Path
import hashlib, re, subprocess, json, zipfile, sys

BASE_SRC=Path('/mnt/data/pass504_src')
SRC=Path('/mnt/data/pass505_src')
BASE_DEP=Path('/mnt/data/pass504_deploy')
DEP=Path('/mnt/data/pass505_deploy')
checks=[]

def check(name, ok, detail=''):
    checks.append((name,bool(ok),detail))

def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()

expected_changed={
'JamOSXRAdapter.js',
'XRInputRaycaster.js',
'xr/controllers/XRControllerEntryPresentationAuthority.js',
'xr/controllers/XRControllerLocatorAuthority.js',
'xr/controllers/XRControllerWireframeVFXAuthority.js',
'xr/hands/XRImmersiveHandRuntimeAuthority.js',
'xr/reality-bend/XRRealityBendRippleEffect.js',
}
base_files={p.relative_to(BASE_SRC/'src') for p in (BASE_SRC/'src').rglob('*') if p.is_file()}
new_files={p.relative_to(SRC/'src') for p in (SRC/'src').rglob('*') if p.is_file()}
changed=set()
for r in base_files|new_files:
    a=BASE_SRC/'src'/r; b=SRC/'src'/r
    if not a.exists() or not b.exists() or a.read_bytes()!=b.read_bytes(): changed.add(str(r))
check('production source delta exactly seven files', changed==expected_changed, ', '.join(sorted(changed)))
check('new semantic locator authority exists', (SRC/'src/xr/controllers/XRControllerLocatorAuthority.js').is_file())
check('source runtime file count 420', len(new_files)==420, str(len(new_files)))

# Source/deploy runtime identity
mismatch=[]
for r in new_files:
    a=SRC/'src'/r; b=DEP/'src'/r
    if not b.exists() or a.read_bytes()!=b.read_bytes(): mismatch.append(str(r))
check('deploy src byte-identical to PASS69.505 source src', not mismatch, ', '.join(mismatch[:5]))

# Syntax all JS
js=list((SRC/'src').rglob('*.js'))
bad=[]
for p in js:
    cp=subprocess.run(['node','--check',str(p)],stdout=subprocess.DEVNULL,stderr=subprocess.PIPE,text=True)
    if cp.returncode: bad.append(str(p.relative_to(SRC/'src')))
check('all 380 runtime JS modules parse', len(js)==380 and not bad, f'count={len(js)} bad={bad[:3]}')

# Relative imports
pat=re.compile(r'''(?:from\s*|import\s*\()\s*["'](\.{1,2}/[^"']+)["']''')
missing=[]
for p in js:
    text=p.read_text(errors='ignore')
    for spec in pat.findall(text):
        base=p.parent/spec
        candidates=[base]
        if base.suffix=='': candidates += [Path(str(base)+'.js'),base/'index.js']
        if not any(c.exists() for c in candidates): missing.append((str(p.relative_to(SRC/'src')),spec))
check('zero missing relative JS imports', not missing, str(missing[:5]))

locator=(SRC/'src/xr/controllers/XRControllerLocatorAuthority.js').read_text()
wire=(SRC/'src/xr/controllers/XRControllerWireframeVFXAuthority.js').read_text()
ripple=(SRC/'src/xr/reality-bend/XRRealityBendRippleEffect.js').read_text()
ray=(SRC/'src/XRInputRaycaster.js').read_text()
entry=(SRC/'src/xr/controllers/XRControllerEntryPresentationAuthority.js').read_text()
handrt=(SRC/'src/xr/hands/XRImmersiveHandRuntimeAuthority.js').read_text()
adapter=(SRC/'src/JamOSXRAdapter.js').read_text()

# Typed states / intended semantics
for token in ['IDLE: \'idle\'','OPEN_HAND_READY: \'open-hand-ready\'','PALM_VERTICAL_ARMED: \'palm-vertical-armed\'','SEARCHING: \'searching\'']:
    check(f'search phase token {token}', token in locator)
for token in ["LOCATABLE: 'locatable'","SEARCH_REVEALED: 'search-revealed'","PROXIMITY_REVEALED: 'proximity-revealed'","FOUND: 'found'","REACQUIRED: 'reacquired'"]:
    check(f'locator phase token {token}', token in locator)
check('locator creates no THREE.Mesh', 'new THREE.Mesh' not in locator)
check('locator creates no Raycaster', 'Raycaster' not in locator)
check('locator performs no scene traverse', '.traverse(' not in locator)
check('locator adds no setTimeout', 'setTimeout' not in locator)
check('locator adds no setInterval', 'setInterval' not in locator)
check('locator adds no requestAnimationFrame', 'requestAnimationFrame' not in locator)
check('locator uses retained mathematical Vector3 point', 'locatorPoint: new THREE.Vector3()' in locator and "RETAINED: 'retained'" in locator)
check('locator only copies grip point when current tracked', "controller?.gripPosePhase === 'tracked'" in locator and 'record.locatorPoint.copy(controller.gripPosePosition)' in locator)
check('search gesture requires open then vertical state sequence', "OPEN_HAND_READY" in locator and "PALM_VERTICAL_ARMED" in locator and "verticalHoldMs: 220" in locator)
check('search ripple source attached/retargeted to hand', 'retargetSearchRipple' in locator and 'hand.palmCenter' in locator and 'hand.fingerAxis' in locator)
check('functional scan samples exact named ripple source', 'sampleSourceFieldAt' in locator and 'SEARCH_RIPPLE_PROFILE.hitCrestThreshold' in locator)
check('search pulse requested on search reveal', 'XR_CONTROLLER_LOCATOR_VISUAL_STATE.SEARCH_PULSE' in locator)
check('found glow requested', 'XR_CONTROLLER_LOCATOR_VISUAL_STATE.FOUND_GLOW' in locator)
check('found location ripple has lower priority 2', 'priority: 2' in locator)
check('hand search ripple has priority 3', 'priority: 3' in locator)
check('proximity movement gate is 0.12m', 'movementProbeMeters: 0.12' in locator)
check('proximity uses squared distance', 'distanceToSquared' in locator)
check('passive proximity has separate pulse', 'PROXIMITY_PULSE' in locator)
check('proximity path does not call ensureSearchRipple inside updateProximity', 'ensureSearchRipple' not in locator[locator.find('updateProximity('):locator.find('markFound(', locator.find('updateProximity('))])

# Existing wireframe authority
check('typed wire locator visual states exist', all(x in wire for x in ["SEARCH_PULSE: 'search-pulse'","PROXIMITY_PULSE: 'proximity-pulse'","FOUND_GLOW: 'found-glow'"]))
check('search wire pulse tranquil period >= 1s', 'periodMs: 1450' in wire)
check('proximity wire pulse quieter/slower', 'periodMs: 1750' in wire and 'maxIntensity: 1.10' in wire)
check('found glow reuses charged existing profile', "transitionTo('charged', 180" in wire)
check('wire disconnect preserves active locator', "'locator-detached'" in wire)

# Ripple fixed pool / priority / source-specific functions
check('reality ripple has deterministic source slot selection', 'findSourceSlot(sourceId, priority)' in ripple)
check('blind writeIndex removed', 'writeIndex' not in ripple)
check('source-specific active query exists', 'hasActiveSource(sourceId' in ripple)
check('source-specific cancel exists', 'cancelSource(sourceId' in ripple)
check('source retarget exists', 'retargetSource(sourceId' in ripple)
check('source-specific field sample exists', 'sampleSourceFieldAt(sourceId' in ripple)
check('source-specific field sample reuses evaluateSourcePressure', 'this.evaluateSourcePressure(source, worldPoint' in ripple)

# Retained visual pose does not reactivate interaction
check('raycaster has typed proven grip-memory phase', 'XR_CONTROLLER_GRIP_MEMORY_PHASE' in ray and ('PROVEN: \"proven\"' in ray or "PROVEN: 'proven'" in ray))
check('retained locator pose reapplies only for locator visual', 'retainedLocatorPose' in ray and 'controllerWireframeVFX.isLocatorVisible' in ray)
check('target-ray current-pose interaction gate preserved', 'targetRayPosePhase === XR_CONTROLLER_POSE_PHASE.TRACKED' in ray)
check('session change clears retained grip memory', 'entry.gripPoseMemoryPhase = XR_CONTROLLER_GRIP_MEMORY_PHASE.EMPTY' in ray)
check('entry presenter pose-loss naming has no locator ownership', 'suppressControllerBodyForPoseLoss' in entry and 'suppressControllerBodyForLocator' not in entry)
check('hand runtime exposes existing physical state read only', 'getControllerPhysicalState(handedness)' in handrt and 'controllerGrasp' in handrt)

# Adapter wiring
check('adapter constructs one locator authority', adapter.count('new XRControllerLocatorAuthority(')==1)
check('adapter starts locator at immersive enter', 'this.controllerLocator?.start?.(performance.now())' in adapter)
check('adapter stops locator at immersive exit', "this.controllerLocator?.stop?.(performance.now(), 'immersive-exit')" in adapter)
check('adapter observes locator after canonical hand runtime update', adapter.find('this.immersiveHandRuntime?.update?.(_frame, dt, now);') < adapter.find('this.controllerLocator?.update?.(now);'))
check('locator disposed before input', adapter.find('this.controllerLocator?.dispose?.();') < adapter.find('this.input.dispose?.();'))

# Protected foundation bytes
protected=[
'xr/hands/XRHandJointSampler.js','xr/hands/XRHandPresentationAuthority.js','xr/hands/XRHolographicHandRenderer.js','xr/hands/XRControllerHandGraspSolver.js','xr/hands/XRHandRayPointerSystem.js','xr/hands/XRPhysicalPokeSystem.js','xr/hands/XRImmersiveCardRailGestureSystem.js','xr/hands/XRImmersiveLimbNavigationGestureResolver.js','xr/hands/XRIndexAimResolver.js','input/XRBrowserWebRailNavigation.js','input/JamOSInputOwnershipDirector.js','CardRail.js','web/search-card-rail/JamOSWebSearchCardRail.js','web/search-card-rail/WebSearchCardRailLifecycleMachine.js','web/search-card-rail/WebSearchCardRailPoseResolver.js']
for r in protected:
    a=BASE_SRC/'src'/r;b=SRC/'src'/r
    check(f'protected byte-identical: {r}', a.exists() and b.exists() and a.read_bytes()==b.read_bytes())

# Deploy shell and assets
index=(DEP/'index.html').read_text(errors='ignore')
check('PASS69.504 assets/index.css shell preserved', './assets/index.css' in index)
check('PASS69.504 search-card-rail.css shell preserved', './assets/web/search-card-rail.css' in index)
check('bad src/styles.css shell remains absent', './src/styles.css' not in index)
base_glbs={p.relative_to(BASE_DEP):sha(p) for p in BASE_DEP.rglob('*.glb')}
new_glbs={p.relative_to(DEP):sha(p) for p in DEP.rglob('*.glb')}
check('all 425 GLBs preserved byte-for-byte', len(base_glbs)==425 and new_glbs==base_glbs, f'base={len(base_glbs)} new={len(new_glbs)}')
check('left holographic hand GLB present/non-empty', (DEP/'assets/xr/hands/holographic/left.glb').stat().st_size==94572)
check('right holographic hand GLB present/non-empty', (DEP/'assets/xr/hands/holographic/right.glb').stat().st_size==94004)
check('no node_modules in deploy', not any(p.name=='node_modules' for p in DEP.rglob('*') if p.is_dir()))
check('deploy root index exists', (DEP/'index.html').is_file())
check('deploy root _headers exists', (DEP/'_headers').is_file())
check('deploy root _redirects exists', (DEP/'_redirects').is_file())

# Version manifest
vm=json.loads((SRC/'jamos-deploy-version.json').read_text())
check('version pass 69.505', vm.get('pass')=='69.505')
check('locator functional-field flag true', vm.get('xrControllerLocatorVisualScanIsFunctionalField') is True)
check('locator no scene traversal flag', vm.get('xrControllerLocatorProximitySceneTraversal') is False)
check('locator no physics collider flag', vm.get('xrControllerLocatorPhysicsCollider') is False)

# Executable behavior probe created separately and already run; rerun now.
probe=subprocess.run(['node','/tmp/pass505_probe/probe.mjs'],capture_output=True,text=True)
check('isolated deliberate-search + passive-proximity behavior probe', probe.returncode==0 and 'PASS505_BEHAVIOR_PROBE_OK' in probe.stdout, (probe.stdout+probe.stderr).strip())

passed=sum(1 for _,ok,_ in checks if ok)
print(f'PASS69.505 AUTOMATED VERIFICATION: {passed}/{len(checks)} passed')
for i,(name,ok,detail) in enumerate(checks,1):
    status='PASS' if ok else 'FAIL'
    print(f'{i:03d}. {status} — {name}' + (f' — {detail}' if detail else ''))
if passed != len(checks): sys.exit(1)
