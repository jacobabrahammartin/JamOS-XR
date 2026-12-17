import * as THREE from 'three';
import { notifyXRHoverGlowContentChanged } from '../../interaction/XRHoverGlowStateMachine.js';
import { XR_PROJECTS_FOLDER_MOVING_FRONT_BODY_NAME, } from '../XRProjectFolderPresenter.js';
import { normalizeXRProjectsMeshText, } from './XRProjectsSectionMeshTypefaceGlyphCache.js';
const STATIC_HEADER_SURFACE_NAME = 'STATIC_BACK_GLASS_HEADER_REST__DO_NOT_ROTATE 1';
const AUTHORED_HIGHLIGHTS_NAME = 'HIGHLIGHTS_3D_TEXT__CENTERED_IN_HEADER 1';
const SURFACE_INSET_X_RATIO = 0.040;
const SURFACE_INSET_Y_RATIO = 0.080;
const HEADER_SIDE_CONTROL_RESERVE_RATIO = 0.19;
const HEADER_MARGIN_Y_RATIO = 0.055;
const HEADER_HIGHLIGHTS_GAP_HEIGHT_RATIO = 0.18;
/** PASS69.189 — lower the generated header surface toward the authored glass bottom edge. */
const HEADER_SURFACE_LOWER_OFFSET_RATIO = 0.04;
const BODY_MARGIN_X_RATIO = 0.045;
const BODY_MARGIN_Y_RATIO = 0.055;
const LETTER_SPACING_RATIO = 0.042;
const LINE_HEIGHT_FACTOR = 1.34;
const FOOTER_PADDING_CAP_RATIO = 0.30;
const PAGE_TRANSITION_SECONDS = 0.22;
function visibleGlyphCount(text) {
    return Array.from(text).filter((character) => character !== ' ' && character !== '\n' && character !== '\t').length;
}
function includeTransformedBounds(target, geometryBounds, matrix) {
    for (const x of [geometryBounds.min.x, geometryBounds.max.x]) {
        for (const y of [geometryBounds.min.y, geometryBounds.max.y]) {
            for (const z of [geometryBounds.min.z, geometryBounds.max.z]) {
                target.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(matrix));
            }
        }
    }
}
function findUniqueAuthoredRuntimeDescendant(root, authoredName) {
    const runtimeName = THREE.PropertyBinding.sanitizeNodeName(authoredName);
    let found = null;
    let count = 0;
    root.traverse((object) => {
        if (object.name !== authoredName && object.name !== runtimeName)
            return;
        count += 1;
        if (!found)
            found = object;
    });
    return count === 1 ? found : null;
}
function resolveGeometryBoundsInFrame(root, frame) {
    root.updateWorldMatrix(true, true);
    frame.updateWorldMatrix(true, true);
    const inverseFrame = frame.matrixWorld.clone().invert();
    const result = new THREE.Box3();
    let meshCount = 0;
    root.traverse((object) => {
        const mesh = object;
        if (!mesh.isMesh || !mesh.geometry)
            return;
        mesh.geometry.computeBoundingBox();
        if (!mesh.geometry.boundingBox)
            return;
        includeTransformedBounds(result, mesh.geometry.boundingBox, inverseFrame.clone().multiply(mesh.matrixWorld));
        meshCount += 1;
    });
    if (meshCount === 0 || result.isEmpty()) {
        throw new Error(`[PASS69.172][FolderText] Authored surface ${root.name || root.uuid} has no measurable mesh bounds`);
    }
    return result;
}
function resolveLocalGeometryBounds(root) {
    return resolveGeometryBoundsInFrame(root, root);
}
function localMatrixAtCanonicalOpen(object, binding) {
    if (object === binding.folderRoot) {
        return new THREE.Matrix4().compose(binding.canonicalPose.folderRootPosition, binding.canonicalPose.folderRootQuaternion, binding.canonicalPose.folderRootScale);
    }
    if (object === binding.masterHingeRoot) {
        return new THREE.Matrix4().compose(object.position, binding.canonicalPose.openHingeQuaternion, object.scale);
    }
    object.updateMatrix();
    return object.matrix.clone();
}
function worldMatrixAtCanonicalOpen(object, binding) {
    const chain = [];
    let cursor = object;
    while (cursor) {
        chain.unshift(cursor);
        cursor = cursor.parent;
    }
    const result = new THREE.Matrix4().identity();
    for (const entry of chain)
        result.multiply(localMatrixAtCanonicalOpen(entry, binding));
    return result;
}
function resolveSurfaceFrontAtCanonicalOpen(surface, bounds, binding) {
    const folderWorld = worldMatrixAtCanonicalOpen(binding.folderRoot, binding);
    const surfaceWorld = worldMatrixAtCanonicalOpen(surface, binding);
    const toFolder = folderWorld.clone().invert().multiply(surfaceWorld);
    const center = bounds.getCenter(new THREE.Vector3());
    const atMin = new THREE.Vector3(center.x, center.y, bounds.min.z).applyMatrix4(toFolder);
    const atMax = new THREE.Vector3(center.x, center.y, bounds.max.z).applyMatrix4(toFolder);
    const outwardSign = atMax.z >= atMin.z ? 1 : -1;
    return {
        localZ: outwardSign > 0 ? bounds.max.z : bounds.min.z,
        outwardSign,
        referenceMinZ: atMin.z,
        referenceMaxZ: atMax.z,
    };
}
function effectiveCanonicalWorldScaleAlongLocalAxis(root, binding, axis) {
    const matrix = worldMatrixAtCanonicalOpen(root, binding);
    const origin = new THREE.Vector3(0, 0, 0).applyMatrix4(matrix);
    const endpoint = axis.clone().applyMatrix4(matrix);
    return Math.max(1e-6, endpoint.sub(origin).length());
}
function resolvePreparedGlyphDepth(root) {
    if (!root)
        return { rearExtent: 0, frontExtent: 0 };
    let hasMesh = false;
    root.traverse((object) => {
        if (object.isMesh)
            hasMesh = true;
    });
    if (!hasMesh)
        return { rearExtent: 0, frontExtent: 0 };
    const bounds = resolveLocalGeometryBounds(root);
    return {
        rearExtent: Math.max(0, -bounds.min.z),
        frontExtent: Math.max(0, bounds.max.z),
    };
}
function easeInOutCubic(value) {
    const t = THREE.MathUtils.clamp(value, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
export class XRFolderProjectsGeneratedTextPresenter {
    glyphCache;
    textMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: false,
        opacity: 1,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    invisibleMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.001,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    headerSurfaceRoot = null;
    bodySurfaceRoot = null;
    headerTextRoot = null;
    bodyTextRoot = null;
    footerTextRoot = null;
    headerPlane = null;
    bodyPlane = null;
    movingFrontBodyRoot = null;
    presentationVisibilityRoot = null;
    binding = null;
    bindingGeneration = 0;
    preparedRevision = 0;
    lastPreparedGlyphCount = 0;
    lastPreparedLineCount = 0;
    lastPreparedWorldCapHeight = 0;
    lastPreparedLocalHeaderCapHeight = 0;
    lastPreparedLocalBodyCapHeight = 0;
    lastPreparedLocalFooterCapHeight = 0;
    lastHeaderGlyphDepth = { rearExtent: 0, frontExtent: 0 };
    lastBodyGlyphDepth = { rearExtent: 0, frontExtent: 0 };
    lastFooterGlyphDepth = { rearExtent: 0, frontExtent: 0 };
    headerTextClearance = 0;
    bodyTextClearance = 0;
    headerSurfaceWidth = 0;
    headerSurfaceHeight = 0;
    headerRegionMinY = 0;
    headerRegionMaxY = 0;
    authoredHighlightsMinY = null;
    authoredHighlightsMaxY = null;
    headerHighlightsGap = 0;
    headerLowerOffsetY = 0;
    bodySurfaceWidth = 0;
    bodySurfaceHeight = 0;
    bodyViewportHeight = 0;
    footerBandHeight = 0;
    bodyOpenFacingSign = 1;
    bodyOpenReferenceMinZ = 0;
    bodyOpenReferenceMaxZ = 0;
    surfaceFailures = [];
    bodyPages = [];
    currentPageIndex = 0;
    requestedPageIndex = 0;
    transitionFromPageIndex = 0;
    pageTransitionDirection = 0;
    pageTransitionProgress = 1;
    pageTravel = 0;
    requestFiniteFrameWork;
    constructor(glyphCache, options = {}) {
        this.glyphCache = glyphCache;
        this.invisibleMaterial.colorWrite = false;
        this.requestFiniteFrameWork = options.requestFiniteFrameWork ?? (() => { });
    }
    bindSurface(binding) {
        const movingFrontBodyRoot = findUniqueAuthoredRuntimeDescendant(binding.movingAssemblyRoot, XR_PROJECTS_FOLDER_MOVING_FRONT_BODY_NAME);
        const headerSurface = findUniqueAuthoredRuntimeDescendant(binding.staticBackRoot, STATIC_HEADER_SURFACE_NAME);
        const authoredHighlights = findUniqueAuthoredRuntimeDescendant(binding.staticBackRoot, AUTHORED_HIGHLIGHTS_NAME);
        const bindingKey = `${binding.staticBackRoot.uuid}:${headerSurface?.uuid ?? 'missing-header'}:${authoredHighlights?.uuid ?? 'missing-highlights'}:${movingFrontBodyRoot?.uuid ?? 'missing-body'}:${binding.bindingRevision}`;
        if (this.headerSurfaceRoot?.userData.jamosXRProjectsTextBindingKey === bindingKey
            || this.bodySurfaceRoot?.userData.jamosXRProjectsTextBindingKey === bindingKey) {
            this.binding = binding;
            this.movingFrontBodyRoot = movingFrontBodyRoot;
            return;
        }
        this.unbind();
        this.binding = binding;
        this.movingFrontBodyRoot = movingFrontBodyRoot;
        this.bindingGeneration += 1;
        this.surfaceFailures = [];
        if (!headerSurface) {
            this.surfaceFailures.push(`missing-static-header:${STATIC_HEADER_SURFACE_NAME}`);
        }
        else {
            const headerBounds = resolveLocalGeometryBounds(headerSurface);
            const headerSize = headerBounds.getSize(new THREE.Vector3());
            const headerCenter = headerBounds.getCenter(new THREE.Vector3());
            const headerFront = resolveSurfaceFrontAtCanonicalOpen(headerSurface, headerBounds, binding);
            const headerBias = Math.max(0.06, headerSize.z * 0.04, headerSize.x * 0.00035);
            this.headerTextClearance = Math.max(0.04, headerBias * 0.5);
            this.headerSurfaceWidth = headerSize.x * (1 - HEADER_SIDE_CONTROL_RESERVE_RATIO * 2);
            const verticalInset = headerSize.y * SURFACE_INSET_Y_RATIO;
            const fullRegionMinY = headerBounds.min.y + verticalInset;
            const fullRegionMaxY = headerBounds.max.y - verticalInset;
            let regionMaxY = fullRegionMaxY;
            if (authoredHighlights) {
                const highlightsBounds = resolveGeometryBoundsInFrame(authoredHighlights, headerSurface);
                const highlightsSize = highlightsBounds.getSize(new THREE.Vector3());
                this.authoredHighlightsMinY = highlightsBounds.min.y;
                this.authoredHighlightsMaxY = highlightsBounds.max.y;
                this.headerHighlightsGap = highlightsSize.y * HEADER_HIGHLIGHTS_GAP_HEIGHT_RATIO;
                regionMaxY = Math.min(fullRegionMaxY, highlightsBounds.min.y - this.headerHighlightsGap);
            }
            else {
                this.surfaceFailures.push(`missing-authored-highlights:${AUTHORED_HIGHLIGHTS_NAME}`);
            }
            if (!(regionMaxY > fullRegionMinY)) {
                throw new Error('[PASS69.174][FolderText] Authored HIGHLIGHTS reservation leaves no generated-header region');
            }
            this.headerLowerOffsetY = headerSize.y * HEADER_SURFACE_LOWER_OFFSET_RATIO;
            this.headerRegionMinY = fullRegionMinY - this.headerLowerOffsetY;
            this.headerRegionMaxY = regionMaxY - this.headerLowerOffsetY;
            this.headerSurfaceHeight = regionMaxY - fullRegionMinY;
            const headerRegionCenterY = (this.headerRegionMinY + this.headerRegionMaxY) * 0.5;
            const surfaceRoot = new THREE.Group();
            surfaceRoot.name = 'XRFolderProjectsHeaderSurface';
            surfaceRoot.position.set(headerCenter.x, headerRegionCenterY, headerFront.localZ + headerFront.outwardSign * headerBias);
            if (headerFront.outwardSign < 0)
                surfaceRoot.rotation.y = Math.PI;
            surfaceRoot.userData.jamosXRProjectsTextBindingKey = bindingKey;
            surfaceRoot.userData.jamosXRProjectsTextRegion = 'static-header-below-authored-highlights';
            surfaceRoot.userData.jamosXRProjectsOpenFacingSign = headerFront.outwardSign;
            surfaceRoot.userData.jamosXRProjectsHeaderRegionMinY = this.headerRegionMinY;
            surfaceRoot.userData.jamosXRProjectsHeaderRegionMaxY = this.headerRegionMaxY;
            surfaceRoot.userData.jamosXRProjectsAuthoredHighlightsMinY = this.authoredHighlightsMinY;
            surfaceRoot.userData.jamosXRProjectsAuthoredHighlightsMaxY = this.authoredHighlightsMaxY;
            surfaceRoot.userData.jamosXRProjectsHighlightsGap = this.headerHighlightsGap;
            surfaceRoot.userData.jamosXRProjectsHeaderLowerOffsetY = this.headerLowerOffsetY;
            surfaceRoot.userData.jamosXRProjectsHeaderPlacementAuthority = 'PASS69.189-authored-highlights-region-lowered-toward-static-glass-bottom';
            headerSurface.add(surfaceRoot);
            const plane = new THREE.Mesh(new THREE.PlaneGeometry(this.headerSurfaceWidth, this.headerSurfaceHeight), this.invisibleMaterial);
            plane.name = 'XRFolderProjectsHeaderInvisiblePlane';
            plane.visible = true;
            plane.renderOrder = 990;
            plane.userData.ignoreXRRaycast = true;
            plane.userData.jamosXRInputActive = false;
            plane.userData.jamosXRProjectsInvisibleTextSurface = true;
            plane.userData.jamosXRProjectsFolderHeaderOnly = true;
            surfaceRoot.add(plane);
            const textRoot = new THREE.Group();
            textRoot.name = 'XRFolderProjectsHeaderTextRoot';
            textRoot.renderOrder = 992;
            textRoot.userData.jamosXRProjectsTextBindingKey = bindingKey;
            textRoot.userData.jamosXRProjectsTextRegion = 'static-header-only';
            surfaceRoot.add(textRoot);
            this.headerSurfaceRoot = surfaceRoot;
            this.headerPlane = plane;
            this.headerTextRoot = textRoot;
        }
        if (!movingFrontBodyRoot) {
            this.surfaceFailures.push(`missing-moving-body:${XR_PROJECTS_FOLDER_MOVING_FRONT_BODY_NAME}`);
        }
        else {
            const bodyBounds = resolveLocalGeometryBounds(movingFrontBodyRoot);
            const bodySize = bodyBounds.getSize(new THREE.Vector3());
            const bodyCenter = bodyBounds.getCenter(new THREE.Vector3());
            const insetX = bodySize.x * SURFACE_INSET_X_RATIO;
            const insetY = bodySize.y * SURFACE_INSET_Y_RATIO;
            this.bodySurfaceWidth = bodySize.x - insetX * 2;
            this.bodySurfaceHeight = bodySize.y - insetY * 2;
            const bodyFront = resolveSurfaceFrontAtCanonicalOpen(movingFrontBodyRoot, bodyBounds, binding);
            const bodyBias = Math.max(0.06, bodySize.z * 0.03, bodySize.x * 0.00035);
            this.bodyTextClearance = Math.max(0.04, bodyBias * 0.5);
            this.bodyOpenFacingSign = bodyFront.outwardSign;
            this.bodyOpenReferenceMinZ = bodyFront.referenceMinZ;
            this.bodyOpenReferenceMaxZ = bodyFront.referenceMaxZ;
            const surfaceRoot = new THREE.Group();
            surfaceRoot.name = 'XRFolderProjectsBodySurface';
            surfaceRoot.position.set(bodyCenter.x, bodyCenter.y, bodyFront.localZ + bodyFront.outwardSign * bodyBias);
            if (bodyFront.outwardSign < 0)
                surfaceRoot.rotation.y = Math.PI;
            surfaceRoot.userData.jamosXRProjectsTextBindingKey = bindingKey;
            surfaceRoot.userData.jamosXRProjectsTextRegion = 'moving-front-open-facing-body-footer-surface';
            surfaceRoot.userData.jamosXRProjectsOpenFacingSign = bodyFront.outwardSign;
            surfaceRoot.userData.jamosXRProjectsOpenReferenceMinZ = bodyFront.referenceMinZ;
            surfaceRoot.userData.jamosXRProjectsOpenReferenceMaxZ = bodyFront.referenceMaxZ;
            movingFrontBodyRoot.add(surfaceRoot);
            const plane = new THREE.Mesh(new THREE.PlaneGeometry(this.bodySurfaceWidth, this.bodySurfaceHeight), this.invisibleMaterial);
            plane.name = 'XRFolderProjectsBodyInvisiblePlane';
            plane.visible = true;
            plane.renderOrder = 990;
            plane.userData.ignoreXRRaycast = true;
            plane.userData.jamosXRInputActive = false;
            plane.userData.jamosXRProjectsInvisibleTextSurface = true;
            plane.userData.jamosXRProjectsFolderMovingBodyOnly = true;
            surfaceRoot.add(plane);
            const bodyRoot = new THREE.Group();
            bodyRoot.name = 'XRFolderProjectsBodyTextRoot';
            bodyRoot.renderOrder = 992;
            bodyRoot.userData.jamosXRProjectsTextBindingKey = bindingKey;
            bodyRoot.userData.jamosXRProjectsTextRegion = 'moving-front-body-paged-copy';
            surfaceRoot.add(bodyRoot);
            const footerRoot = new THREE.Group();
            footerRoot.name = 'XRFolderProjectsFooterTextRoot';
            footerRoot.renderOrder = 993;
            footerRoot.userData.jamosXRProjectsTextBindingKey = bindingKey;
            footerRoot.userData.jamosXRProjectsTextRegion = 'moving-front-body-fixed-footer';
            surfaceRoot.add(footerRoot);
            this.bodySurfaceRoot = surfaceRoot;
            this.bodyPlane = plane;
            this.bodyTextRoot = bodyRoot;
            this.footerTextRoot = footerRoot;
        }
    }
    async preparePresentation(input) {
        const binding = this.binding;
        const generation = this.bindingGeneration;
        if (!binding)
            throw new Error('[PASS69.172][FolderText] Surface binding is unavailable');
        if (!this.headerTextRoot && !this.bodyTextRoot) {
            throw new Error(`[PASS69.172][FolderText] No authored folder text regions resolved (${this.surfaceFailures.join(', ')})`);
        }
        if (!(input.referenceWorldCapHeight > 0)) {
            throw new Error('[PASS69.172][FolderText] Black-box prepared world cap-height reference is unavailable');
        }
        const headerText = this.headerTextRoot ? normalizeXRProjectsMeshText(input.copy.header.join('\n')) : '';
        const bodyText = this.bodyTextRoot ? normalizeXRProjectsMeshText(input.copy.body.join('\n\n')) : '';
        const footerText = this.footerTextRoot ? normalizeXRProjectsMeshText(input.copy.footerLink ?? '') : '';
        const completeText = [headerText, bodyText, footerText].filter(Boolean).join('\n');
        await this.glyphCache.prepareText(completeText);
        if (generation !== this.bindingGeneration || binding !== this.binding || binding.projectId !== input.projectId) {
            throw new Error('[PASS69.172][FolderText] Stale preparation rejected after surface rebind');
        }
        this.clearPreparedMeshes();
        const visibilityRoot = new THREE.Group();
        visibilityRoot.name = `XRFolderProjectsPresentation_${input.projectId}_${input.contentRevision}`;
        visibilityRoot.visible = false;
        visibilityRoot.userData.jamosXRProjectsTextPresentation = 'folder-two-surface-header-body-footer';
        visibilityRoot.userData.jamosXRProjectsTextProjectId = input.projectId;
        visibilityRoot.userData.jamosXRProjectsTextContentRevision = input.contentRevision;
        visibilityRoot.userData.jamosXRProjectsGlyphScaleReferenceAuthority = 'PASS69.172-blackbox-final-world-cap-height-canonical-folder-pose';
        visibilityRoot.userData.jamosXRProjectsTextSurfaceFailures = [...this.surfaceFailures];
        binding.folderRoot.add(visibilityRoot);
        this.presentationVisibilityRoot = visibilityRoot;
        const canonicalCapHeight = this.glyphCache.getCanonicalCapHeight();
        let headerLayout = { meshes: [], lines: [], lineHeight: 0, capHeight: 0, fontScale: 0 };
        let footerLayout = { meshes: [], lines: [], lineHeight: 0, capHeight: 0, fontScale: 0 };
        let bodyLayout = { pageMeshes: [], totalLineCount: 0 };
        if (this.headerTextRoot) {
            const headerCapHeight = input.referenceWorldCapHeight / effectiveCanonicalWorldScaleAlongLocalAxis(this.headerTextRoot, binding, new THREE.Vector3(0, 1, 0));
            this.lastPreparedLocalHeaderCapHeight = headerCapHeight;
            headerLayout = this.layoutHeader(headerText, this.headerTextRoot, headerCapHeight, headerCapHeight / canonicalCapHeight);
            this.lastHeaderGlyphDepth = resolvePreparedGlyphDepth(this.headerTextRoot);
            this.headerTextRoot.position.z = this.lastHeaderGlyphDepth.rearExtent + this.headerTextClearance;
            this.headerTextRoot.userData.jamosXRProjectsScaledGlyphRearExtent = this.lastHeaderGlyphDepth.rearExtent;
            this.headerTextRoot.userData.jamosXRProjectsTextClearanceLocal = this.headerTextClearance;
        }
        if (this.bodyTextRoot && this.footerTextRoot) {
            const bodyCapHeight = input.referenceWorldCapHeight / effectiveCanonicalWorldScaleAlongLocalAxis(this.bodyTextRoot, binding, new THREE.Vector3(0, 1, 0));
            const footerCapHeight = input.referenceWorldCapHeight / effectiveCanonicalWorldScaleAlongLocalAxis(this.footerTextRoot, binding, new THREE.Vector3(0, 1, 0));
            this.lastPreparedLocalBodyCapHeight = bodyCapHeight;
            this.lastPreparedLocalFooterCapHeight = footerCapHeight;
            footerLayout = this.layoutFooter(footerText, this.footerTextRoot, footerCapHeight, footerCapHeight / canonicalCapHeight);
            bodyLayout = this.layoutBodyPages(bodyText, this.bodyTextRoot, bodyCapHeight, bodyCapHeight / canonicalCapHeight);
            this.lastBodyGlyphDepth = resolvePreparedGlyphDepth(this.bodyTextRoot);
            this.lastFooterGlyphDepth = resolvePreparedGlyphDepth(this.footerTextRoot);
            this.bodyTextRoot.position.z = this.lastBodyGlyphDepth.rearExtent + this.bodyTextClearance;
            this.footerTextRoot.position.z = this.lastFooterGlyphDepth.rearExtent + this.bodyTextClearance;
            this.bodyTextRoot.userData.jamosXRProjectsScaledGlyphRearExtent = this.lastBodyGlyphDepth.rearExtent;
            this.footerTextRoot.userData.jamosXRProjectsScaledGlyphRearExtent = this.lastFooterGlyphDepth.rearExtent;
            this.bodyTextRoot.userData.jamosXRProjectsTextClearanceLocal = this.bodyTextClearance;
            this.footerTextRoot.userData.jamosXRProjectsTextClearanceLocal = this.bodyTextClearance;
        }
        const orderedMeshes = [
            ...headerLayout.meshes,
            ...(bodyLayout.pageMeshes[0] ?? []),
            ...footerLayout.meshes,
            ...bodyLayout.pageMeshes.slice(1).flat(),
        ];
        for (const mesh of orderedMeshes)
            mesh.visible = false;
        const expectedCount = visibleGlyphCount(completeText);
        if (orderedMeshes.length !== expectedCount) {
            this.clearPreparedMeshes();
            throw new Error(`[PASS69.172][FolderText] Prepared ${orderedMeshes.length}/${expectedCount} required glyph meshes`);
        }
        this.preparedRevision = input.contentRevision;
        this.lastPreparedGlyphCount = orderedMeshes.length;
        this.lastPreparedLineCount = headerLayout.lines.length + bodyLayout.totalLineCount + footerLayout.lines.length;
        this.lastPreparedWorldCapHeight = input.referenceWorldCapHeight;
        visibilityRoot.userData.jamosXRProjectsFolderHeaderLineCount = headerLayout.lines.length;
        visibilityRoot.userData.jamosXRProjectsFolderBodyLineCount = bodyLayout.totalLineCount;
        visibilityRoot.userData.jamosXRProjectsFolderBodyPageCount = this.bodyPages.length;
        visibilityRoot.userData.jamosXRProjectsFolderFooterLineCount = footerLayout.lines.length;
        visibilityRoot.userData.jamosXRProjectsFolderWorldCapHeight = input.referenceWorldCapHeight;
        visibilityRoot.userData.jamosXRProjectsFolderBodyLocalCapHeight = this.lastPreparedLocalBodyCapHeight;
        visibilityRoot.userData.jamosXRHoverGlowRole = 'text';
        visibilityRoot.userData.jamosXRProjectsFolderCanonicalPoseAuthority = 'stored-full-root-pose-plus-open-hinge-quaternion';
        notifyXRHoverGlowContentChanged(visibilityRoot, 'projects-folder-text-prepared');
        return {
            section: `projects:folder:${input.projectId}:${input.contentRevision}`,
            phraseRoot: visibilityRoot,
            orderedCharacterMeshes: orderedMeshes,
        };
    }
    requestBodyPageStep(direction) {
        if (this.bodyPages.length <= 1)
            return false;
        const baseIndex = this.pageTransitionDirection === 0 ? this.currentPageIndex : this.requestedPageIndex;
        const nextIndex = THREE.MathUtils.clamp(baseIndex + direction, 0, this.bodyPages.length - 1);
        if (nextIndex === baseIndex)
            return false;
        this.cancelPageTransition(false);
        this.transitionFromPageIndex = this.currentPageIndex;
        this.requestedPageIndex = nextIndex;
        this.pageTransitionDirection = nextIndex > this.currentPageIndex ? 1 : -1;
        this.pageTransitionProgress = 0;
        const outgoing = this.bodyPages[this.transitionFromPageIndex];
        const incoming = this.bodyPages[this.requestedPageIndex];
        outgoing.visible = true;
        incoming.visible = true;
        outgoing.position.y = 0;
        incoming.position.y = -this.pageTransitionDirection * this.pageTravel;
        this.requestFiniteFrameWork('projects-folder-body-page-step');
        return true;
    }
    update(deltaSeconds) {
        if (this.pageTransitionDirection === 0)
            return false;
        const outgoing = this.bodyPages[this.transitionFromPageIndex];
        const incoming = this.bodyPages[this.requestedPageIndex];
        if (!outgoing || !incoming) {
            this.cancelPageTransition(true);
            return false;
        }
        this.pageTransitionProgress = Math.min(1, this.pageTransitionProgress + Math.max(0, deltaSeconds) / PAGE_TRANSITION_SECONDS);
        const eased = easeInOutCubic(this.pageTransitionProgress);
        outgoing.position.y = this.pageTransitionDirection * this.pageTravel * eased;
        incoming.position.y = -this.pageTransitionDirection * this.pageTravel * (1 - eased);
        if (this.pageTransitionProgress >= 1) {
            outgoing.visible = false;
            outgoing.position.y = 0;
            incoming.position.y = 0;
            incoming.visible = true;
            this.currentPageIndex = this.requestedPageIndex;
            this.transitionFromPageIndex = this.currentPageIndex;
            this.pageTransitionDirection = 0;
            this.pageTransitionProgress = 1;
            return false;
        }
        return true;
    }
    hasActiveFrameWork() {
        return this.pageTransitionDirection !== 0;
    }
    resetBodyPaging(reason) {
        void reason;
        this.cancelPageTransition(true);
    }
    clearImmediate() {
        this.clearPreparedMeshes();
    }
    unbind() {
        this.bindingGeneration += 1;
        this.clearPreparedMeshes();
        this.headerSurfaceRoot?.parent?.remove(this.headerSurfaceRoot);
        this.bodySurfaceRoot?.parent?.remove(this.bodySurfaceRoot);
        try {
            this.headerPlane?.geometry.dispose();
        }
        catch { }
        try {
            this.bodyPlane?.geometry.dispose();
        }
        catch { }
        this.headerSurfaceRoot = null;
        this.bodySurfaceRoot = null;
        this.headerTextRoot = null;
        this.bodyTextRoot = null;
        this.footerTextRoot = null;
        this.headerPlane = null;
        this.bodyPlane = null;
        this.movingFrontBodyRoot = null;
        this.binding = null;
        this.headerSurfaceWidth = 0;
        this.headerSurfaceHeight = 0;
        this.headerRegionMinY = 0;
        this.headerRegionMaxY = 0;
        this.authoredHighlightsMinY = null;
        this.authoredHighlightsMaxY = null;
        this.headerHighlightsGap = 0;
        this.headerLowerOffsetY = 0;
        this.bodySurfaceWidth = 0;
        this.bodySurfaceHeight = 0;
        this.bodyViewportHeight = 0;
        this.footerBandHeight = 0;
        this.lastPreparedWorldCapHeight = 0;
        this.lastPreparedLocalHeaderCapHeight = 0;
        this.lastPreparedLocalBodyCapHeight = 0;
        this.lastPreparedLocalFooterCapHeight = 0;
        this.lastHeaderGlyphDepth = { rearExtent: 0, frontExtent: 0 };
        this.lastBodyGlyphDepth = { rearExtent: 0, frontExtent: 0 };
        this.lastFooterGlyphDepth = { rearExtent: 0, frontExtent: 0 };
        this.headerTextClearance = 0;
        this.bodyTextClearance = 0;
        this.bodyOpenFacingSign = 1;
        this.bodyOpenReferenceMinZ = 0;
        this.bodyOpenReferenceMaxZ = 0;
        this.surfaceFailures = [];
    }
    dispose() {
        this.unbind();
        this.textMaterial.dispose();
        this.invisibleMaterial.dispose();
    }
    getReport() {
        return {
            bound: !!this.binding,
            projectId: this.binding?.projectId ?? null,
            cardIndex: this.binding?.cardIndex ?? null,
            bindingRevision: this.binding?.bindingRevision ?? null,
            movingFrontBodyRoot: this.movingFrontBodyRoot?.name ?? null,
            surfaceFailures: [...this.surfaceFailures],
            preparedRevision: this.preparedRevision,
            preparedGlyphCount: this.lastPreparedGlyphCount,
            preparedLineCount: this.lastPreparedLineCount,
            preparedWorldCapHeight: this.lastPreparedWorldCapHeight,
            preparedLocalHeaderCapHeight: this.lastPreparedLocalHeaderCapHeight,
            preparedLocalBodyCapHeight: this.lastPreparedLocalBodyCapHeight,
            preparedLocalFooterCapHeight: this.lastPreparedLocalFooterCapHeight,
            headerGlyphDepth: this.lastHeaderGlyphDepth,
            bodyGlyphDepth: this.lastBodyGlyphDepth,
            footerGlyphDepth: this.lastFooterGlyphDepth,
            headerTextClearance: this.headerTextClearance,
            bodyTextClearance: this.bodyTextClearance,
            headerSurfaceWidth: this.headerSurfaceWidth,
            headerSurfaceHeight: this.headerSurfaceHeight,
            headerRegionMinY: this.headerRegionMinY,
            headerRegionMaxY: this.headerRegionMaxY,
            authoredHighlightsMinY: this.authoredHighlightsMinY,
            authoredHighlightsMaxY: this.authoredHighlightsMaxY,
            headerHighlightsGap: this.headerHighlightsGap,
            headerLowerOffsetY: this.headerLowerOffsetY,
            headerPlacementAuthority: 'PASS69.189-authored-highlights-region-lowered-toward-static-glass-bottom',
            bodySurfaceWidth: this.bodySurfaceWidth,
            bodySurfaceHeight: this.bodySurfaceHeight,
            bodyViewportHeight: this.bodyViewportHeight,
            footerBandHeight: this.footerBandHeight,
            bodyOpenFacingSign: this.bodyOpenFacingSign,
            bodyOpenReferenceMinZ: this.bodyOpenReferenceMinZ,
            bodyOpenReferenceMaxZ: this.bodyOpenReferenceMaxZ,
            bodyPageCount: this.bodyPages.length,
            currentBodyPageIndex: this.currentPageIndex,
            requestedBodyPageIndex: this.requestedPageIndex,
            bodyPageTransitionActive: this.hasActiveFrameWork(),
            headerSurfaceParent: this.headerSurfaceRoot?.parent?.name ?? null,
            bodySurfaceParent: this.bodySurfaceRoot?.parent?.name ?? null,
            headerParent: this.headerTextRoot?.parent?.name ?? null,
            bodyParent: this.bodyTextRoot?.parent?.name ?? null,
            footerParent: this.footerTextRoot?.parent?.name ?? null,
            placement: 'PASS69.189-lowered-header-surface-plus-pass69.174-highlights-aware-region-plus-pass69.172-two-surface-depth-clearance',
            glyphCache: this.glyphCache.getReport(),
        };
    }
    layoutHeader(text, root, capHeight, fontScale) {
        if (!text)
            return { meshes: [], lines: [], lineHeight: 0, capHeight, fontScale };
        const letterSpacing = capHeight * LETTER_SPACING_RATIO;
        const lineHeight = capHeight * LINE_HEIGHT_FACTOR;
        const lines = this.wrapText(text, fontScale, letterSpacing, this.headerSurfaceWidth);
        const availableHeight = this.headerSurfaceHeight * (1 - HEADER_MARGIN_Y_RATIO * 2);
        if (lines.length * lineHeight > availableHeight + 1e-6) {
            throw new Error(`[PASS69.172][FolderText] Header copy requires ${lines.length} lines at the black-box glyph scale but only ${Math.floor(availableHeight / lineHeight)} fit`);
        }
        const meshes = [];
        let baselineY = (lines.length - 1) * lineHeight * 0.5;
        for (const line of lines) {
            const lineWidth = this.measure(line, fontScale, letterSpacing);
            this.createLineGlyphs(line, root, meshes, -lineWidth * 0.5, baselineY, fontScale, letterSpacing, 994);
            baselineY -= lineHeight;
        }
        return { meshes, lines, lineHeight, capHeight, fontScale };
    }
    layoutFooter(text, root, capHeight, fontScale) {
        if (!text) {
            this.footerBandHeight = 0;
            return { meshes: [], lines: [], lineHeight: 0, capHeight, fontScale };
        }
        const letterSpacing = capHeight * LETTER_SPACING_RATIO;
        const lineHeight = capHeight * LINE_HEIGHT_FACTOR;
        const lines = this.wrapText(text, fontScale, letterSpacing, this.bodySurfaceWidth * (1 - BODY_MARGIN_X_RATIO * 2));
        this.footerBandHeight = lines.length * lineHeight + capHeight * FOOTER_PADDING_CAP_RATIO * 2;
        if (this.footerBandHeight >= this.bodySurfaceHeight) {
            throw new Error('[PASS69.172][FolderText] Fixed footer consumes the complete moving-body surface');
        }
        const meshes = [];
        const bottom = -this.bodySurfaceHeight * 0.5 + capHeight * FOOTER_PADDING_CAP_RATIO;
        let baselineY = bottom + capHeight + (lines.length - 1) * lineHeight;
        for (const line of lines) {
            const lineWidth = this.measure(line, fontScale, letterSpacing);
            this.createLineGlyphs(line, root, meshes, -lineWidth * 0.5, baselineY, fontScale, letterSpacing, 996);
            baselineY -= lineHeight;
        }
        return { meshes, lines, lineHeight, capHeight, fontScale };
    }
    layoutBodyPages(text, root, capHeight, fontScale) {
        const letterSpacing = capHeight * LETTER_SPACING_RATIO;
        const lineHeight = capHeight * LINE_HEIGHT_FACTOR;
        const maxWidth = this.bodySurfaceWidth * (1 - BODY_MARGIN_X_RATIO * 2);
        const lines = this.wrapText(text, fontScale, letterSpacing, maxWidth);
        const verticalMargins = this.bodySurfaceHeight * BODY_MARGIN_Y_RATIO * 2;
        this.bodyViewportHeight = Math.max(lineHeight, this.bodySurfaceHeight - this.footerBandHeight - verticalMargins);
        const linesPerPage = Math.max(1, Math.floor(this.bodyViewportHeight / lineHeight));
        this.pageTravel = this.bodyViewportHeight + capHeight * 0.35;
        const pageMeshes = [];
        const pageCount = Math.max(1, Math.ceil(lines.length / linesPerPage));
        for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
            const pageRoot = new THREE.Group();
            pageRoot.name = `XRFolderProjectsBodyPage_${pageIndex}`;
            pageRoot.visible = pageIndex === 0;
            pageRoot.userData.jamosXRProjectsFolderBodyPageIndex = pageIndex;
            pageRoot.userData.jamosXRProjectsFolderBodyPageLineCapacity = linesPerPage;
            root.add(pageRoot);
            this.bodyPages.push(pageRoot);
            const pageLines = lines.slice(pageIndex * linesPerPage, (pageIndex + 1) * linesPerPage);
            const meshes = [];
            const top = this.bodySurfaceHeight * 0.5 - this.bodySurfaceHeight * BODY_MARGIN_Y_RATIO;
            let baselineY = top - capHeight;
            for (const line of pageLines) {
                this.createLineGlyphs(line, pageRoot, meshes, -this.bodySurfaceWidth * 0.5 + this.bodySurfaceWidth * BODY_MARGIN_X_RATIO, baselineY, fontScale, letterSpacing, 995);
                baselineY -= lineHeight;
            }
            pageMeshes.push(meshes);
        }
        this.currentPageIndex = 0;
        this.requestedPageIndex = 0;
        this.transitionFromPageIndex = 0;
        this.pageTransitionDirection = 0;
        this.pageTransitionProgress = 1;
        return { pageMeshes, totalLineCount: lines.length };
    }
    createLineGlyphs(line, root, ordered, startX, baselineY, fontScale, letterSpacing, renderOrder) {
        let x = startX;
        for (const character of line) {
            if (character === ' ') {
                x += this.glyphCache.measureCharacter(' ', fontScale);
                continue;
            }
            const instance = this.glyphCache.createGlyphInstance(character, this.textMaterial);
            instance.mesh.scale.setScalar(fontScale);
            instance.mesh.position.set(x - instance.prototype.bounds.min.x * fontScale, baselineY - instance.prototype.baselineY * fontScale, 0);
            instance.mesh.renderOrder = renderOrder;
            instance.mesh.visible = false;
            root.add(instance.mesh);
            ordered.push(instance.mesh);
            x += instance.prototype.advance * fontScale + letterSpacing;
        }
    }
    wrapText(text, fontScale, letterSpacing, maxWidth) {
        const lines = [];
        for (const paragraph of text.split('\n')) {
            if (!paragraph.trim()) {
                lines.push('');
                continue;
            }
            let line = '';
            for (const word of paragraph.trim().split(/\s+/)) {
                const candidate = line ? `${line} ${word}` : word;
                if (line && this.measure(candidate, fontScale, letterSpacing) > maxWidth) {
                    lines.push(line);
                    line = word;
                }
                else {
                    line = candidate;
                }
            }
            if (line)
                lines.push(line);
        }
        return lines;
    }
    measure(text, fontScale, letterSpacing) {
        let width = 0;
        for (const character of text) {
            width += this.glyphCache.measureCharacter(character, fontScale);
            if (character !== ' ')
                width += letterSpacing;
        }
        return width;
    }
    cancelPageTransition(resetToFirstPage) {
        if (resetToFirstPage) {
            this.currentPageIndex = 0;
            this.requestedPageIndex = 0;
        }
        else if (this.pageTransitionDirection !== 0) {
            this.currentPageIndex = this.requestedPageIndex;
        }
        this.transitionFromPageIndex = this.currentPageIndex;
        this.pageTransitionDirection = 0;
        this.pageTransitionProgress = 1;
        for (let index = 0; index < this.bodyPages.length; index += 1) {
            const page = this.bodyPages[index];
            page.position.y = 0;
            page.visible = index === this.currentPageIndex;
        }
    }
    clearPreparedMeshes() {
        this.cancelPageTransition(true);
        for (const page of this.bodyPages)
            page.parent?.remove(page);
        this.bodyPages = [];
        for (const root of [this.headerTextRoot, this.footerTextRoot]) {
            if (!root)
                continue;
            for (const child of [...root.children]) {
                child.traverse((object) => { object.visible = false; });
                root.remove(child);
            }
        }
        this.presentationVisibilityRoot?.parent?.remove(this.presentationVisibilityRoot);
        this.presentationVisibilityRoot = null;
    }
}
