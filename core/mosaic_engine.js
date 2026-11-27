/**
 * core/mosaic_engine.js
 * Pure data generation and vector/canvas rendering engine for Tiling Stripes v2.
 */

(function () {
  const {
    D4_METADATA,
    transformGridCoords,
    composeD4,
    invertD4,
    applyD4ToContext,
    getAllowedTransformsForSymmetry,
    resolveCellSymmetry,
    getCellStabilizer,
    isTileInvariantUnder,
    getCompatibleTiles
  } = window.D4Symmetry;

  const {
    TILE_RENDERERS,
    getTransformedTileId,
    getNextTileInFamily
  } = window.TileRegistry;

  const EdgeSignatures = window.TileEdgeSignatures ||
    (typeof require === 'function' ? require('./tile_edge_signatures.js') : null);

  const EDIT_SCOPES = {
    canvas_center: {
      id: 'canvas_center',
      name: 'Centro do Canvas',
      subtitle: 'Simetria Global Pura',
      shortcut: '1',
      description: 'Repete a edição ao redor do centro do mosaico, sem depender dos blocos.'
    },
    orbit_sym: {
      id: 'orbit_sym',
      name: 'Órbita (Bloco+Grade)',
      subtitle: 'Caleidoscópio Hierárquico',
      shortcut: '2',
      description: 'Combina a simetria do bloco com a da grade.'
    },
    block_sym: {
      id: 'block_sym',
      name: 'Dentro do Supertile',
      subtitle: '4 quadrantes do bloco',
      shortcut: '3',
      description: 'Repete a edição apenas dentro do bloco clicado.'
    },
    all_blocks: {
      id: 'all_blocks',
      name: 'Todos os Supertiles',
      subtitle: 'Grade inteira sincronizada',
      shortcut: '4',
      description: 'Repete a edição em todos os blocos, respeitando a orientação de cada um.'
    },
    single: {
      id: 'single',
      name: 'Livre (Pontual)',
      subtitle: 'Sem espelhamento',
      shortcut: '5',
      description: 'Edita apenas a área sob o cursor.'
    },
    same_tile: {
      id: 'same_tile',
      name: 'Mesmo Tile',
      subtitle: 'Substituição global',
      shortcut: '6',
      description: 'Afeta todas as peças iguais à peça sob o cursor.'
    }
  };

  // Distinct palette for orbit badges (Illustrator layer colors style)
  const ORBIT_COLORS = [
    [0, 210, 255],   // #1 Cyan
    [255, 145, 0],   // #2 Orange
    [170, 100, 255], // #3 Purple
    [76, 217, 100],  // #4 Green
    [255, 75, 130],  // #5 Pink
    [255, 214, 10],  // #6 Yellow
    [90, 200, 250],  // #7 Light Blue
    [255, 105, 97]   // #8 Coral
  ];

  /**
   * Generates a single canonical source Block (Supertile) of size N x N subtiles
   * where N = 2 * subdivision.
   */
  function generateSourceBlock(subdivision, blockSymmetryMode, allowedTiles, randomPick) {
    const N = Math.max(1, subdivision * 2);
    const sourceMap = Array.from({ length: N }, () => new Array(N).fill(null));
    const cells = Array.from({ length: N }, () => new Array(N).fill(null));

    // Step 1: Resolve symmetry relations inside the N x N block and generate canonical subtiles
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const rel = resolveCellSymmetry(r, c, N, N, blockSymmetryMode);
        if (rel.isSource) {
          let pickedTileId;

          if (blockSymmetryMode === 'kaleidoscope') {
            // Modo Caleidoscópio (Livre / Permissivo):
            // Espelha e rotaciona livremente os tiles selecionados pelo usuário em 8 octantes
            // sem travar nem forçar invariância nos eixos.
            pickedTileId = allowedTiles.length > 0 ? randomPick(allowedTiles) : 84;
          } else {
            // Modos Estritos (mandala_d4, rotational_c4, bilateral_d2):
            // Exige invariância sob o estabilizador da célula.
            const stabilizer = getCellStabilizer(r, c, N, N, blockSymmetryMode);
            const compatible = getCompatibleTiles(allowedTiles, stabilizer);

            if (compatible.length > 0) {
              pickedTileId = randomPick(compatible);
            } else {
              // O tile vazio (#84) é o comportamento garantido quando o D4 for impossível
              pickedTileId = 84;
            }
          }

          sourceMap[r][c] = {
            baseTileId: pickedTileId
          };
        }
      }
    }

    // Step 2: Populate all N x N subtile slots by transforming from their canonical source slot
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const rel = resolveCellSymmetry(r, c, N, N, blockSymmetryMode);
        const src = sourceMap[rel.sourceRow]?.[rel.sourceCol] || { baseTileId: 0 };
        const transformedTileId = getTransformedTileId(src.baseTileId, rel.transformFromSource);

        cells[r][c] = {
          row: r,
          col: c,
          baseTileId: src.baseTileId,
          tileId: transformedTileId,
          transform: rel.transformFromSource,
          sourceSubtile: [rel.sourceRow, rel.sourceCol],
          isCanonicalSubtile: rel.isSource
        };
      }
    }

    return {
      subtilesPerSide: N,
      subdivision,
      blockSymmetryMode,
      cells
    };
  }

  /**
   * Applies a D4 transformation to an entire N x N Block (both positions and tile orientations).
   */
  function transformBlock(sourceBlock, transformKey) {
    const N = sourceBlock.subtilesPerSide;
    const nextCells = Array.from({ length: N }, () => new Array(N).fill(null));

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const [tr, tc] = transformGridCoords(r, c, N, N, transformKey);
        const srcCell = sourceBlock.cells[r][c];
        const nextTileId = getTransformedTileId(srcCell.tileId, transformKey);
        const nextTransform = composeD4(transformKey, srcCell.transform);

        nextCells[tr][tc] = {
          row: tr,
          col: tc,
          baseTileId: srcCell.baseTileId,
          tileId: nextTileId,
          transform: nextTransform,
          sourceSubtile: srcCell.sourceSubtile,
          isCanonicalSubtile: srcCell.isCanonicalSubtile && transformKey === 'id'
        };
      }
    }

    return {
      subtilesPerSide: N,
      subdivision: sourceBlock.subdivision,
      blockSymmetryMode: sourceBlock.blockSymmetryMode,
      cells: nextCells
    };
  }

  function shuffleWithPick(items, pick) {
    const pool = items.slice();
    const out = [];
    while (pool.length) {
      const value = pick(pool);
      const idx = pool.indexOf(value);
      if (idx < 0) break;
      out.push(value);
      pool.splice(idx, 1);
    }
    return out;
  }

  /**
   * Computes average edge continuity for a finished mosaic (right/bottom pairs).
   */
  function computeMosaicEdgeStats(mosaicData, signatures) {
    const stats = { edges: 0, total: 0, average: 0, perfect: 0, fillPairs: 0 };
    if (!mosaicData || !mosaicData.grid || !signatures) return stats;
    const N = mosaicData.subtilesPerSide;
    const cellAt = (r, c) => {
      const br = Math.floor(r / N);
      const bc = Math.floor(c / N);
      return mosaicData.grid[br]?.[bc]?.cells?.[r % N]?.[c % N] || null;
    };
    const scorePair = (a, sideA, b, sideB) => {
      const profileA = signatures.getOrientedProfile(a.baseTileId, a.transform);
      const profileB = signatures.getOrientedProfile(b.baseTileId, b.transform);
      const sideProfileA = profileA.sides[sideA];
      const sideProfileB = profileB.sides[sideB];
      const score = signatures.scoreSide(sideProfileA, sideProfileB);
      stats.edges++;
      stats.total += score;
      if (score >= 0.999) stats.perfect++;
      if (sideProfileA.coverage > 0 && sideProfileB.coverage > 0) stats.fillPairs++;
    };
    const R = mosaicData.rows * N;
    const C = mosaicData.cols * N;
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        const cell = cellAt(r, c);
        if (!cell) continue;
        if (c + 1 < C) {
          const right = cellAt(r, c + 1);
          if (right) scorePair(cell, 'right', right, 'left');
        }
        if (r + 1 < R) {
          const bottom = cellAt(r + 1, c);
          if (bottom) scorePair(cell, 'bottom', bottom, 'top');
        }
      }
    }
    stats.average = stats.edges ? stats.total / stats.edges : 0;
    return stats;
  }

  /**
   * Builds the canonical variable graph and cell topology for either:
   * - Global continuous domain (`blockSymmetryMode === 'none'`): orbits are resolved
   *   across the full R x C subtile grid, allowing continuous compositions across block walls.
   * - Hierarchical block domain (`blockSymmetryMode !== 'none'`): each source block
   *   of size N x N has its own internal symmetry orbits replicated across the macro grid.
   */
  function buildSymmetryVariableGraph(rows, cols, subdivision, gridSymmetryMode, blockSymmetryMode, allowedTiles, pick) {
    const N = Math.max(1, subdivision * 2);
    const R = rows * N;
    const C = cols * N;
    const isGlobalDomain = blockSymmetryMode === 'none';

    const cellRelations = Array.from({ length: rows }, () => new Array(cols).fill(null));
    const orbitIds = new Map();
    const sourceKeys = [];
    const seenSource = new Set();
    let nextOrbitId = 1;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const rel = resolveCellSymmetry(r, c, rows, cols, gridSymmetryMode);
        cellRelations[r][c] = rel;
        const key = `${rel.sourceRow},${rel.sourceCol}`;
        if (!orbitIds.has(key)) orbitIds.set(key, nextOrbitId++);
        if (rel.isSource && !seenSource.has(key)) {
          seenSource.add(key);
          sourceKeys.push({ row: rel.sourceRow, col: rel.sourceCol });
        }
      }
    }

    const plans = new Map();
    const variables = [];
    const actualCells = [];
    const indexByRC = new Map();

    if (isGlobalDomain) {
      const globalVarByRC = new Map();
      for (let gr = 0; gr < R; gr++) {
        for (let gc = 0; gc < C; gc++) {
          const rel = resolveCellSymmetry(gr, gc, R, C, gridSymmetryMode);
          if (!rel.isSource) continue;
          let candidates;
          if (gridSymmetryMode === 'kaleidoscope') {
            candidates = allowedTiles.length ? allowedTiles.slice() : [84];
          } else {
            const stabilizer = getCellStabilizer(gr, gc, R, C, gridSymmetryMode);
            candidates = getCompatibleTiles(allowedTiles, stabilizer);
            if (candidates.length === 0) candidates = [84];
          }
          candidates = Array.from(new Set(candidates)).sort((a, b) => a - b);
          const varIndex = variables.length;
          variables.push({
            blockKey: 'global',
            sr: gr,
            sc: gc,
            isGlobal: true,
            candidates,
            tileId: pick(candidates)
          });
          globalVarByRC.set(`${gr},${gc}`, varIndex);
        }
      }

      for (let gr = 0; gr < R; gr++) {
        for (let gc = 0; gc < C; gc++) {
          const rel = resolveCellSymmetry(gr, gc, R, C, gridSymmetryMode);
          const varIndex = globalVarByRC.get(`${rel.sourceRow},${rel.sourceCol}`);
          if (varIndex === undefined) continue;
          const index = actualCells.length;
          actualCells.push({
            index,
            actualRow: gr,
            actualCol: gc,
            blockRow: Math.floor(gr / N),
            blockCol: Math.floor(gc / N),
            subRow: gr % N,
            subCol: gc % N,
            varIndex,
            orientation: rel.transformFromSource,
            override: null
          });
          indexByRC.set(`${gr},${gc}`, index);
        }
      }
    } else {
      function addPlan(blockRow, blockCol) {
        const key = `${blockRow},${blockCol}`;
        if (plans.has(key)) return;
        const vars = [];
        for (let sr = 0; sr < N; sr++) {
          for (let sc = 0; sc < N; sc++) {
            const rel = resolveCellSymmetry(sr, sc, N, N, blockSymmetryMode);
            if (!rel.isSource) continue;

            let candidates;
            if (blockSymmetryMode === 'kaleidoscope') {
              candidates = allowedTiles.length ? allowedTiles.slice() : [84];
            } else {
              const stabilizer = getCellStabilizer(sr, sc, N, N, blockSymmetryMode);
              candidates = getCompatibleTiles(allowedTiles, stabilizer);
              if (candidates.length === 0) candidates = [84];
            }
            candidates = Array.from(new Set(candidates)).sort((a, b) => a - b);
            const varIndex = variables.length;
            variables.push({
              blockKey: key,
              sr,
              sc,
              isGlobal: false,
              candidates,
              tileId: pick(candidates)
            });
            vars.push({ sr, sc, varIndex });
          }
        }
        plans.set(key, { blockRow, blockCol, vars });
      }

      for (const source of sourceKeys) addPlan(source.row, source.col);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const rel = cellRelations[r][c];
          addPlan(rel.sourceRow, rel.sourceCol);
        }
      }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const rel = cellRelations[r][c];
          const key = `${rel.sourceRow},${rel.sourceCol}`;
          const plan = plans.get(key);
          const varBySource = new Map(plan.vars.map((v) => [`${v.sr},${v.sc}`, v.varIndex]));
          for (let sr = 0; sr < N; sr++) {
            for (let sc = 0; sc < N; sc++) {
              const srcRel = resolveCellSymmetry(sr, sc, N, N, blockSymmetryMode);
              const varIndex = varBySource.get(`${srcRel.sourceRow},${srcRel.sourceCol}`);
              if (varIndex === undefined) continue;
              const [tr, tc] = transformGridCoords(sr, sc, N, N, rel.transformFromSource);
              const actualRow = r * N + tr;
              const actualCol = c * N + tc;
              const rcKey = `${actualRow},${actualCol}`;
              if (indexByRC.has(rcKey)) continue;
              const orientation = composeD4(rel.transformFromSource, srcRel.transformFromSource);
              const index = actualCells.length;
              actualCells.push({
                index,
                actualRow,
                actualCol,
                blockRow: r,
                blockCol: c,
                subRow: tr,
                subCol: tc,
                varIndex,
                orientation,
                override: null
              });
              indexByRC.set(rcKey, index);
            }
          }
        }
      }
    }

    return {
      N,
      R,
      C,
      isGlobalDomain,
      cellRelations,
      orbitIds,
      totalOrbits: nextOrbitId - 1,
      plans,
      variables,
      actualCells,
      indexByRC
    };
  }

  /**
   * Packs a solved variable graph into the canonical grid[br][bc].cells[sr][sc] mosaic shape.
   */
  function materializeMosaicFromGraph(rows, cols, subdivision, gridSymmetryMode, blockSymmetryMode, graph) {
    const { N, cellRelations, orbitIds, totalOrbits, plans, variables, actualCells, indexByRC, isGlobalDomain } = graph;
    const grid = Array.from({ length: rows }, () => new Array(cols).fill(null));
    const blocksFlat = [];

    if (isGlobalDomain) {
      for (let br = 0; br < rows; br++) {
        for (let bc = 0; bc < cols; bc++) {
          const rel = cellRelations[br][bc];
          const key = `${rel.sourceRow},${rel.sourceCol}`;
          const cells = Array.from({ length: N }, () => new Array(N).fill(null));
          for (let sr = 0; sr < N; sr++) {
            for (let sc = 0; sc < N; sc++) {
              const gr = br * N + sr;
              const gc = bc * N + sc;
              const cellIdx = indexByRC.get(`${gr},${gc}`);
              const aCell = actualCells[cellIdx];
              const baseTileId = variables[aCell.varIndex] ? variables[aCell.varIndex].tileId : 84;
              const transform = aCell.orientation || 'id';
              cells[sr][sc] = {
                row: sr,
                col: sc,
                baseTileId,
                tileId: getTransformedTileId(baseTileId, transform),
                transform,
                sourceSubtile: [variables[aCell.varIndex].sr, variables[aCell.varIndex].sc],
                isCanonicalSubtile: transform === 'id'
              };
            }
          }
          const blockInstance = {
            row: br,
            col: bc,
            index: br * cols + bc,
            orbitId: orbitIds.get(key),
            sourceRow: rel.sourceRow,
            sourceCol: rel.sourceCol,
            isCanonicalSource: rel.isSource,
            transformFromSource: rel.transformFromSource,
            subtilesPerSide: N,
            subdivision,
            cells
          };
          grid[br][bc] = blockInstance;
          blocksFlat.push(blockInstance);
        }
      }
    } else {
      const sourceBlocks = new Map();
      for (const [key, plan] of plans.entries()) {
        const cells = Array.from({ length: N }, () => new Array(N).fill(null));
        const varBySource = new Map(plan.vars.map((v) => [
          `${v.sr},${v.sc}`,
          variables[v.varIndex] ? variables[v.varIndex].tileId : 84
        ]));
        for (let sr = 0; sr < N; sr++) {
          for (let sc = 0; sc < N; sc++) {
            const rel = resolveCellSymmetry(sr, sc, N, N, blockSymmetryMode);
            const baseTileId = varBySource.get(`${rel.sourceRow},${rel.sourceCol}`) ?? 84;
            cells[sr][sc] = {
              row: sr,
              col: sc,
              baseTileId,
              tileId: getTransformedTileId(baseTileId, rel.transformFromSource),
              transform: rel.transformFromSource,
              sourceSubtile: [rel.sourceRow, rel.sourceCol],
              isCanonicalSubtile: rel.isSource
            };
          }
        }
        sourceBlocks.set(key, {
          subtilesPerSide: N,
          subdivision,
          blockSymmetryMode,
          cells
        });
      }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const rel = cellRelations[r][c];
          const key = `${rel.sourceRow},${rel.sourceCol}`;
          const sourceBlock = sourceBlocks.get(key);
          const transformed = rel.transformFromSource === 'id'
            ? sourceBlock
            : transformBlock(sourceBlock, rel.transformFromSource);
          const blockInstance = {
            row: r,
            col: c,
            index: r * cols + c,
            orbitId: orbitIds.get(key),
            sourceRow: rel.sourceRow,
            sourceCol: rel.sourceCol,
            isCanonicalSource: rel.isSource,
            transformFromSource: rel.transformFromSource,
            subtilesPerSide: transformed.subtilesPerSide,
            subdivision: transformed.subdivision,
            cells: transformed.cells
          };
          grid[r][c] = blockInstance;
          blocksFlat.push(blockInstance);
        }
      }
    }

    return {
      rows,
      cols,
      subdivision,
      subtilesPerSide: N,
      gridSymmetryMode,
      blockSymmetryMode,
      globalSymmetryDomain: isGlobalDomain,
      totalOrbits,
      grid,
      blocks: blocksFlat
    };
  }

  /**
   * Edge-matched generation.
   *
   * The symmetry structure is unchanged: only canonical source cells are
   * assigned, and every other cell is derived through D4. Candidate tiles are
   * chosen (and then locally improved) so that touching sides have the same
   * fill/background signature. This keeps the mathematical D4 invariants while
   * letting light regions continue from one subtile into the next.
   */
  function generateEdgeMatchedMosaic(config, randomPick, frozenCells) {
    if (!EdgeSignatures) {
      throw new Error('TileEdgeSignatures is not loaded; edge-matched generation is unavailable.');
    }

    const rows = Math.max(1, parseInt(config.rows, 10) || 4);
    const cols = Math.max(1, parseInt(config.cols, 10) || 4);
    const subdivision = Math.max(1, Math.min(4, parseInt(config.subdivision, 10) || 2));
    const gridSymmetryMode = config.gridSymmetryMode || 'mandala_d4';
    const blockSymmetryMode = config.syncBlockSymmetry
      ? gridSymmetryMode
      : (config.blockSymmetryMode || 'mandala_d4');
    const allowedTiles = Array.isArray(config.allowedTiles) ? config.allowedTiles : [];
    if (typeof EdgeSignatures.warm === 'function') EdgeSignatures.warm(allowedTiles);
    const pick = typeof randomPick === 'function'
      ? randomPick
      : (arr) => arr[Math.floor(Math.random() * arr.length)];
    // 0 keeps the original greedy fit; 1 lets variety outweigh seam quality.
    const variability = Math.max(0, Math.min(1, Number(config.edgeVariability) || 0));

    const graph = buildSymmetryVariableGraph(
      rows, cols, subdivision, gridSymmetryMode, blockSymmetryMode, allowedTiles, pick
    );
    const { N, variables, actualCells, indexByRC } = graph;

    const edges = [];
    for (const cell of actualCells) {
      const right = indexByRC.get(`${cell.actualRow},${cell.actualCol + 1}`);
      if (right !== undefined) {
        edges.push({ a: cell.index, sideA: 'right', b: right, sideB: 'left' });
      }
      const bottom = indexByRC.get(`${cell.actualRow + 1},${cell.actualCol}`);
      if (bottom !== undefined) {
        edges.push({ a: cell.index, sideA: 'bottom', b: bottom, sideB: 'top' });
      }
    }

    const varCells = Array.from({ length: variables.length }, () => []);
    for (const cell of actualCells) varCells[cell.varIndex].push(cell.index);

    const varEdges = Array.from({ length: variables.length }, () => []);
    const varNeighbors = Array.from({ length: variables.length }, () => new Set());
    for (let ei = 0; ei < edges.length; ei++) {
      const edge = edges[ei];
      const va = actualCells[edge.a].varIndex;
      const vb = actualCells[edge.b].varIndex;
      varEdges[va].push(ei);
      if (vb !== va) {
        varEdges[vb].push(ei);
        varNeighbors[va].add(vb);
        varNeighbors[vb].add(va);
      }
    }

    // Repetition bookkeeping for the variability pass: how many canonical
    // variables already use each tile. Structural D4 copies share a variable,
    // so this counts the choices a person actually made, not the copies.
    const usageCounts = new Map();
    if (variability > 0) {
      for (let i = 0; i < variables.length; i++) {
        const tileId = variables[i].tileId;
        usageCounts.set(tileId, (usageCounts.get(tileId) || 0) + 1);
      }
    }

    // Cheap prefilter metadata: for each affected edge, which side of the
    // candidate tile touches a neighbour that does not move with this variable.
    const varEdgeInfo = Array.from({ length: variables.length }, (_, varIndex) => {
      const cells = varCells[varIndex];
      const cellSet = new Set(cells);
      const localByCell = new Map(cells.map((ci, k) => [ci, k]));
      const infos = [];
      for (const ei of varEdges[varIndex]) {
        const edge = edges[ei];
        const aAffected = cellSet.has(edge.a);
        const bAffected = cellSet.has(edge.b);
        if (aAffected && bAffected) {
          infos.push({ ei, localIndex: -1, candidateSide: null, neighborCell: -1, neighborSide: null });
        } else if (aAffected) {
          infos.push({
            ei,
            localIndex: localByCell.get(edge.a),
            candidateSide: edge.sideA,
            neighborCell: edge.b,
            neighborSide: edge.sideB
          });
        } else {
          infos.push({
            ei,
            localIndex: localByCell.get(edge.b),
            candidateSide: edge.sideB,
            neighborCell: edge.a,
            neighborSide: edge.sideA
          });
        }
      }
      return infos;
    });

    // Frozen cells are fixed points. The whole orbit of a frozen canonical cell
    // is locked so the optimiser cannot move a lock through its D4 copies.
    const frozen = frozenCells instanceof Map
      ? frozenCells
      : new Map(Array.isArray(frozenCells) ? frozenCells : []);
    const lockedVars = new Set();
    for (const [frozenKey, data] of frozen.entries()) {
      const parts = String(frozenKey).split(',').map(Number);
      if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) continue;
      const [br, bc, sr, sc] = parts;
      const cellIndex = indexByRC.get(`${br * N + sr},${bc * N + sc}`);
      if (cellIndex === undefined) continue;
      const baseTileId = data && Number.isInteger(data.baseTileId) ? data.baseTileId : 84;
      const transform = data && typeof data.transform === 'string' ? data.transform : 'id';
      actualCells[cellIndex].override = { baseTileId, transform };
      lockedVars.add(actualCells[cellIndex].varIndex);
    }

    const getCellProfile = (cell) => {
      const baseTileId = cell.override
        ? cell.override.baseTileId
        : (variables[cell.varIndex] ? variables[cell.varIndex].tileId : 84);
      const transform = cell.override ? cell.override.transform : cell.orientation;
      return EdgeSignatures.getOrientedProfile(baseTileId, transform);
    };

    const profiles = actualCells.map(getCellProfile);

    // Candidate profiles depend only on (candidate, cell orientation), so they
    // are memoised per variable. This removes repeated lookups from the inner
    // candidate loop and makes the second optimisation pass nearly free.
    const candidateProfileCache = Array.from({ length: variables.length }, () => new Map());
    const getCandidateProfiles = (varIndex, candidate) => {
      const cache = candidateProfileCache[varIndex];
      let list = cache.get(candidate);
      if (list) return list;
      const cells = varCells[varIndex];
      list = new Array(cells.length);
      for (let k = 0; k < cells.length; k++) {
        const cell = actualCells[cells[k]];
        list[k] = cell.override
          ? EdgeSignatures.getOrientedProfile(cell.override.baseTileId, cell.override.transform)
          : EdgeSignatures.getOrientedProfile(candidate, cell.orientation);
      }
      cache.set(candidate, list);
      return list;
    };

    const scoreEdge = (edgeIndex, replacements) => {
      const edge = edges[edgeIndex];
      const profileA = (replacements && replacements[edge.a]) || profiles[edge.a];
      const profileB = (replacements && replacements[edge.b]) || profiles[edge.b];
      return EdgeSignatures.scoreSide(profileA.sides[edge.sideA], profileB.sides[edge.sideB]);
    };

    const passes = Math.max(1, Math.min(4, parseInt(config.edgeMatchPasses, 10) || 2));
    const tieTolerance = 1e-6;
    let dirty = new Set(variables.map((_, i) => i));

    for (let pass = 0; pass < passes; pass++) {
      let changed = false;
      const nextDirty = new Set();
      const order = shuffleWithPick(variables.map((_, i) => i), pick);
      for (const varIndex of order) {
        if (!dirty.has(varIndex) || lockedVars.has(varIndex)) continue;
        const affectedCells = varCells[varIndex];
        const affectedEdges = varEdges[varIndex];
        if (affectedCells.length === 0 || affectedEdges.length === 0) continue;

        const currentTileId = variables[varIndex].tileId;
        let currentLocal = 0;
        for (const ei of affectedEdges) currentLocal += scoreEdge(ei, null);

        let bestScore = currentLocal;
        let bestCandidates = [currentTileId];
        const scored = [[currentTileId, currentLocal]];
        const replacements = [];
        const infos = varEdgeInfo[varIndex];

        // Rank candidates by exact side-mask matches, then by how close their
        // ink coverage is to the neighbours. Only the best few are fully scored.
        const ranking = [];
        for (const candidate of variables[varIndex].candidates) {
          if (candidate === currentTileId) continue;
          let candidateProfiles;
          try {
            candidateProfiles = getCandidateProfiles(varIndex, candidate);
          } catch (err) {
            continue;
          }
          let exactMatches = 0;
          let coverageDelta = 0;
          let checkedEdges = 0;
          for (const info of infos) {
            if (info.localIndex < 0) continue;
            const candidateSide = candidateProfiles[info.localIndex].sides[info.candidateSide];
            const neighbourSide = profiles[info.neighborCell].sides[info.neighborSide];
            if (candidateSide.bitWord0 === neighbourSide.bitWord0 &&
              candidateSide.bitWord1 === neighbourSide.bitWord1) {
              exactMatches++;
            }
            coverageDelta += Math.abs(candidateSide.coverage - neighbourSide.coverage);
            checkedEdges++;
          }
          ranking.push({ candidate, exactMatches, coverageDelta, checkedEdges });
        }

        ranking.sort((a, b) =>
          (b.exactMatches - a.exactMatches) ||
          (a.coverageDelta - b.coverageDelta) ||
          (a.candidate - b.candidate)
        );
        const maxExact = ranking.length ? ranking[0].exactMatches : 0;
        const configuredLimit = parseInt(config.edgeMatchCandidateLimit, 10);
        const automaticLimit = actualCells.length > 1000 ? 16 : 20;
        const variabilityBonus = Math.round(variability * 16);
        const candidateLimit = Number.isFinite(configuredLimit) && configuredLimit > 0
          ? Math.min(configuredLimit, ranking.length)
          : Math.min(ranking.length, (maxExact > 0 ? automaticLimit : automaticLimit + 12) + variabilityBonus);
        const shortlist = ranking.slice(0, candidateLimit);

        for (const entry of shortlist) {
          const candidate = entry.candidate;
          const candidateProfiles = getCandidateProfiles(varIndex, candidate);
          for (let k = 0; k < affectedCells.length; k++) {
            replacements[affectedCells[k]] = candidateProfiles[k];
          }
          let local = 0;
          for (const ei of affectedEdges) local += scoreEdge(ei, replacements);
          scored.push([candidate, local]);
          if (local > bestScore + tieTolerance) {
            bestScore = local;
            bestCandidates = [candidate];
          } else if (Math.abs(local - bestScore) <= tieTolerance) {
            bestCandidates.push(candidate);
          }
        }

        let chosen = currentTileId;
        if (variability > 0) {
          // Temperature-style gate: the slider widens how much seam quality a
          // candidate may sacrifice. Inside that window the least-repeated tile
          // wins, so the pressure is for *different* tiles rather than noise.
          const edgeCount = Math.max(1, affectedEdges.length);
          const seamWindow = variability * edgeCount * 0.5;
          const neighborVars = varNeighbors[varIndex];
          let bestNovelty = -1;
          let bestLocal = -Infinity;
          let bestIds = [];
          for (let i = 0; i < scored.length; i++) {
            const tileId = scored[i][0];
            const local = scored[i][1];
            if (local < bestScore - seamWindow - tieTolerance) continue;
            const uses = usageCounts.get(tileId) || 0;
            const repeatNovelty = 1 / (1 + uses);
            let neighborRepeats = 0;
            if (neighborVars.size) {
              for (const neighbor of neighborVars) {
                if (variables[neighbor].tileId === tileId) neighborRepeats++;
              }
            }
            const neighborNovelty = neighborVars.size
              ? 1 - 0.5 * (neighborRepeats / neighborVars.size)
              : 1;
            const novelty = repeatNovelty * neighborNovelty;
            if (novelty > bestNovelty + tieTolerance) {
              bestNovelty = novelty;
              bestLocal = local;
              bestIds = [tileId];
            } else if (Math.abs(novelty - bestNovelty) <= tieTolerance) {
              if (local > bestLocal + tieTolerance) {
                bestLocal = local;
                bestIds = [tileId];
              } else if (Math.abs(local - bestLocal) <= tieTolerance) {
                bestIds.push(tileId);
              }
            }
          }
          if (bestIds.length) chosen = pick(bestIds);
        } else if (bestScore > currentLocal + tieTolerance) {
          chosen = pick(bestCandidates);
        } else if (pass === 0) {
          const tied = scored
            .filter(([, score]) => Math.abs(score - currentLocal) <= tieTolerance)
            .map(([id]) => id);
          if (tied.length > 1) chosen = pick(tied);
        }

        if (chosen !== currentTileId) {
          variables[varIndex].tileId = chosen;
          const chosenProfiles = getCandidateProfiles(varIndex, chosen);
          for (let k = 0; k < affectedCells.length; k++) {
            profiles[affectedCells[k]] = chosenProfiles[k];
          }
          if (variability > 0) {
            usageCounts.set(currentTileId, Math.max(0, (usageCounts.get(currentTileId) || 0) - 1));
            usageCounts.set(chosen, (usageCounts.get(chosen) || 0) + 1);
          }
          for (const neighbour of varNeighbors[varIndex]) nextDirty.add(neighbour);
          changed = true;
        }
      }
      if (!changed || nextDirty.size === 0) break;
      dirty = nextDirty;
    }

    const mosaic = materializeMosaicFromGraph(
      rows, cols, subdivision, gridSymmetryMode, blockSymmetryMode, graph
    );
    mosaic.generationMode = 'edge_match';
    mosaic.edgeMatch = true;
    mosaic.edgeVariability = variability;

    if (frozen.size) {
      applyFrozenCells(mosaic, frozen);
    }
    mosaic.edgeMatchStats = computeMosaicEdgeStats(mosaic, EdgeSignatures);
    return mosaic;
  }

  /**
   * Synthesizes a closed, interwoven circuit-and-motif mosaic (SCMS) using
   * Z2 plaquette/relative-boundary operators over the active symmetry orbits
   * and dynamic topological classification of both built-in and custom tiles.
   */
  function generateCircuitsMosaic(config, randomPick, frozenCells) {
    if (!EdgeSignatures) {
      throw new Error('TileEdgeSignatures is not loaded; circuit generation is unavailable.');
    }

    const rows = Math.max(1, parseInt(config.rows, 10) || 4);
    const cols = Math.max(1, parseInt(config.cols, 10) || 4);
    const subdivision = Math.max(1, Math.min(4, parseInt(config.subdivision, 10) || 2));
    const gridSymmetryMode = config.gridSymmetryMode || 'mandala_d4';
    const blockSymmetryMode = config.syncBlockSymmetry
      ? gridSymmetryMode
      : (config.blockSymmetryMode || 'mandala_d4');
    const allowedTiles = Array.isArray(config.allowedTiles) ? config.allowedTiles : [];
    if (typeof EdgeSignatures.warm === 'function') EdgeSignatures.warm(allowedTiles);
    const pick = typeof randomPick === 'function'
      ? randomPick
      : (arr) => arr[Math.floor(Math.random() * arr.length)];
    const clamp01 = (v, fb) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fb;
    };
    const variability = clamp01(config.edgeVariability, 0);
    const circuitClosure = clamp01(config.circuitClosure, 0.85);
    const circuitWeave = clamp01(config.circuitWeave, 0.55);
    const circuitFocal = clamp01(config.circuitFocal, 0.65);

    const graph = buildSymmetryVariableGraph(
      rows, cols, subdivision, gridSymmetryMode, blockSymmetryMode, allowedTiles, pick
    );
    const { N, R, C, isGlobalDomain, variables, actualCells, indexByRC } = graph;

    const frozen = frozenCells instanceof Map
      ? frozenCells
      : new Map(Array.isArray(frozenCells) ? frozenCells : []);
    const lockedVars = new Set();
    for (const [frozenKey, data] of frozen.entries()) {
      const parts = String(frozenKey).split(',').map(Number);
      if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) continue;
      const [br, bc, sr, sc] = parts;
      const cellIndex = indexByRC.get(`${br * N + sr},${bc * N + sc}`);
      if (cellIndex === undefined) continue;
      const baseTileId = data && Number.isInteger(data.baseTileId) ? data.baseTileId : 84;
      const transform = data && typeof data.transform === 'string' ? data.transform : 'id';
      actualCells[cellIndex].override = { baseTileId, transform };
      lockedVars.add(actualCells[cellIndex].varIndex);
    }

    if (allowedTiles.length === 0) {
      for (const v of variables) v.tileId = 84;
      const emptyMosaic = materializeMosaicFromGraph(
        rows, cols, subdivision, gridSymmetryMode, blockSymmetryMode, graph
      );
      emptyMosaic.generationMode = 'circuits';
      emptyMosaic.edgeMatch = true;
      emptyMosaic.edgeVariability = variability;
      emptyMosaic.circuitClosure = circuitClosure;
      emptyMosaic.circuitWeave = circuitWeave;
      emptyMosaic.circuitFocal = circuitFocal;
      if (frozen.size) applyFrozenCells(emptyMosaic, frozen);
      emptyMosaic.edgeMatchStats = computeMosaicEdgeStats(emptyMosaic, EdgeSignatures);
      return emptyMosaic;
    }

    const catalog = EdgeSignatures.analyzeCatalog(allowedTiles);
    const viableGrammars = catalog.rankedGrammars.filter(
      (g) => g.corners.length > 0 || g.straights.length > 0
    );

    if (viableGrammars.length === 0) {
      const fallback = generateEdgeMatchedMosaic(
        Object.assign({}, config, { generationMode: 'edge_match', edgeMatch: true }),
        pick,
        frozen
      );
      fallback.generationMode = 'circuits';
      fallback.circuitClosure = circuitClosure;
      fallback.circuitWeave = circuitWeave;
      fallback.circuitFocal = circuitFocal;
      return fallback;
    }

    // Include custom-tile grammars reliably and vary across rich grammars via pick + variability.
    const topScore = viableGrammars[0].score;
    const minScore = variability >= 0.45 ? 0 : topScore * (0.62 - variability * 0.4);
    const grammarPool = [];
    for (const g of viableGrammars) {
      const hasCustom = g.tileIds.some((id) => id >= 85);
      if (g.score >= minScore || hasCustom) {
        const weight = hasCustom ? 2 : 1;
        for (let w = 0; w < weight; w++) grammarPool.push(g);
      }
    }
    const primaryGrammar = pick(grammarPool.length ? grammarPool : viableGrammars);
    const primaryKey = primaryGrammar.grammarKey;

    // Detect secondary grammar reachable via adapter junctions/connectors (e.g. Ref 1 style)
    let secondaryKey = null;
    for (const tid of catalog.adapters) {
      const topo = catalog.byTileId.get(tid);
      if (!topo || !topo.grammarKeys.includes(primaryKey)) continue;
      const other = topo.grammarKeys.find((gk) => gk !== primaryKey && gk !== '0' && gk !== 'FULL');
      if (other && catalog.grammars.has(other)) {
        secondaryKey = other;
        break;
      }
    }

    // Build edge-activation graph over the full R x C cell grid (symmetric under active group)
    const H = Array.from({ length: R }, () => new Uint8Array(Math.max(0, C - 1))); // (r,c)-(r,c+1)
    const V = Array.from({ length: Math.max(0, R - 1) }, () => new Uint8Array(C)); // (r,c)-(r+1,c)
    const BT = new Uint8Array(C); // top boundary of row 0
    const BB = new Uint8Array(C); // bottom boundary of row R-1
    const BL = new Uint8Array(R); // left boundary of col 0
    const BR = new Uint8Array(R); // right boundary of col C-1

    const edgeSymMode = isGlobalDomain ? gridSymmetryMode : blockSymmetryMode;
    const edgeDomainR = isGlobalDomain ? R : N;
    const edgeDomainC = isGlobalDomain ? C : N;
    const edgeTransforms = getAllowedTransformsForSymmetry(edgeSymMode, edgeDomainR, edgeDomainC);

    function toggleEdgeInDomain(ar, ac, br, bc) {
      if (ar === br && Math.abs(ac - bc) === 1) {
        const cMin = Math.min(ac, bc);
        if (ar >= 0 && ar < R && cMin >= 0 && cMin < C - 1) H[ar][cMin] ^= 1;
      } else if (ac === bc && Math.abs(ar - br) === 1) {
        const rMin = Math.min(ar, br);
        if (rMin >= 0 && rMin < R - 1 && ac >= 0 && ac < C) V[rMin][ac] ^= 1;
      }
    }

    function applyPlaquetteOrbit(vr, vc) {
      const touchedH = new Set();
      const touchedV = new Set();
      const baseSegments = [
        [vr - 1, vc - 1, vr - 1, vc],
        [vr, vc - 1, vr, vc],
        [vr - 1, vc - 1, vr, vc - 1],
        [vr - 1, vc, vr, vc]
      ];
      const blockOffsets = isGlobalDomain
        ? [[0, 0]]
        : Array.from({ length: rows * cols }, (_, idx) => [Math.floor(idx / cols) * N, (idx % cols) * N]);

      for (const [r0, c0, r1, c1] of baseSegments) {
        for (const g of edgeTransforms) {
          const [tr0, tc0] = transformGridCoords(r0, c0, edgeDomainR, edgeDomainC, g);
          const [tr1, tc1] = transformGridCoords(r1, c1, edgeDomainR, edgeDomainC, g);
          if (tr0 === tr1 && Math.abs(tc0 - tc1) === 1) {
            const cMin = Math.min(tc0, tc1);
            if (isGlobalDomain) {
              touchedH.add(`${tr0},${cMin}`);
            } else {
              for (const [brOff, bcOff] of blockOffsets) {
                touchedH.add(`${brOff + tr0},${bcOff + cMin}`);
              }
            }
          } else if (tc0 === tc1 && Math.abs(tr0 - tr1) === 1) {
            const rMin = Math.min(tr0, tr1);
            if (isGlobalDomain) {
              touchedV.add(`${rMin},${tc0}`);
            } else {
              for (const [brOff, bcOff] of blockOffsets) {
                touchedV.add(`${brOff + rMin},${bcOff + tc0}`);
              }
            }
          }
        }
      }
      for (const k of touchedH) {
        const [r, c] = k.split(',').map(Number);
        if (r >= 0 && r < R && c >= 0 && c < C - 1) H[r][c] ^= 1;
      }
      for (const k of touchedV) {
        const [r, c] = k.split(',').map(Number);
        if (r >= 0 && r < R - 1 && c >= 0 && c < C) V[r][c] ^= 1;
      }
    }

    function applyBoundaryArcOrbit(rStart, cStart, cExit) {
      const touchedH = new Set();
      const touchedV = new Set();
      const touchedB = new Set();
      const segs = [];
      // Path from (rStart, cStart) up to row 0, along row 0 to cExit, and out top boundary
      for (let r = rStart; r > 0; r--) segs.push([r, cStart, r - 1, cStart]);
      const step = cExit >= cStart ? 1 : -1;
      for (let c = cStart; c !== cExit; c += step) segs.push([0, c, 0, c + step]);

      const applySingleDomain = (brOff, bcOff) => {
        for (const [r0, c0, r1, c1] of segs) {
          for (const g of edgeTransforms) {
            const [tr0, tc0] = transformGridCoords(r0, c0, edgeDomainR, edgeDomainC, g);
            const [tr1, tc1] = transformGridCoords(r1, c1, edgeDomainR, edgeDomainC, g);
            if (tr0 === tr1 && Math.abs(tc0 - tc1) === 1) {
              touchedH.add(`${brOff + tr0},${bcOff + Math.min(tc0, tc1)}`);
            } else if (tc0 === tc1 && Math.abs(tr0 - tr1) === 1) {
              touchedV.add(`${brOff + Math.min(tr0, tr1)},${bcOff + tc0}`);
            }
          }
        }
        for (const g of edgeTransforms) {
          const [tr, tc] = transformGridCoords(0, cExit, edgeDomainR, edgeDomainC, g);
          // Determine which side 'top' transforms into under g
          const topDir = ['top', 'right', 'bottom', 'left'];
          const rotatedSide = (g === 'r90') ? 'right'
            : (g === 'r180') ? 'bottom'
              : (g === 'r270') ? 'left'
                : (g === 'my') ? 'bottom'
                  : (g === 'md') ? 'left'
                    : (g === 'mad') ? 'right'
                      : 'top';
          if (rotatedSide === 'top' && tr === 0) touchedB.add(`T:${bcOff + tc}`);
          else if (rotatedSide === 'bottom' && tr === edgeDomainR - 1) touchedB.add(`B:${bcOff + tc}`);
          else if (rotatedSide === 'left' && tc === 0) touchedB.add(`L:${brOff + tr}`);
          else if (rotatedSide === 'right' && tc === edgeDomainC - 1) touchedB.add(`R:${brOff + tr}`);
        }
      };

      if (isGlobalDomain) {
        applySingleDomain(0, 0);
      } else {
        for (let br = 0; br < rows; br++) {
          for (let bc = 0; bc < cols; bc++) {
            applySingleDomain(br * N, bc * N);
          }
        }
      }

      for (const k of touchedH) {
        const [r, c] = k.split(',').map(Number);
        if (r >= 0 && r < R && c >= 0 && c < C - 1) H[r][c] ^= 1;
      }
      for (const k of touchedV) {
        const [r, c] = k.split(',').map(Number);
        if (r >= 0 && r < R - 1 && c >= 0 && c < C) V[r][c] ^= 1;
      }
      for (const k of touchedB) {
        const [side, idxStr] = k.split(':');
        const idx = Number(idxStr);
        if (side === 'T' && idx >= 0 && idx < C) BT[idx] ^= 1;
        else if (side === 'B' && idx >= 0 && idx < C) BB[idx] ^= 1;
        else if (side === 'L' && idx >= 0 && idx < R) BL[idx] ^= 1;
        else if (side === 'R' && idx >= 0 && idx < R) BR[idx] ^= 1;
      }
    }

    // Enumerate canonical dual vertices (plaquette orbits) in the domain
    const halfVR = Math.floor(edgeDomainR / 2);
    const halfVC = Math.floor(edgeDomainC / 2);
    const dualCenterR = edgeDomainR / 2;
    const dualCenterC = edgeDomainC / 2;
    const plaquettePool = [];
    const seenDualOrbits = new Set();

    for (let vr = 1; vr <= halfVR; vr++) {
      for (let vc = 1; vc <= halfVC; vc++) {
        if ((edgeSymMode === 'mandala_d4' || edgeSymMode === 'kaleidoscope') && edgeDomainR === edgeDomainC && vr > vc) {
          continue;
        }
        const key = `${vr},${vc}`;
        if (seenDualOrbits.has(key)) continue;
        seenDualOrbits.add(key);
        const distCenter = Math.max(Math.abs(vr - dualCenterR), Math.abs(vc - dualCenterC));
        const zone = distCenter <= 1.5 ? 'center' : (vc >= halfVC - 1 || vr >= halfVR - 1 ? 'cardinal' : 'corner');
        plaquettePool.push({ vr, vc, distCenter, zone });
      }
    }

    const archetypes = ['carpet_quatrefoil', 'interwoven_rects', 'medallion_frame', 'organic_circuit'];
    const archetype = pick(variability > 0.65 ? archetypes : archetypes.slice(0, 3));

    const toggleRectOrbit = (r0, c0, r1, c1) => {
      for (let vr = Math.max(1, r0); vr <= Math.min(halfVR, r1); vr++) {
        for (let vc = Math.max(1, c0); vc <= Math.min(halfVC, c1); vc++) {
          if ((edgeSymMode === 'mandala_d4' || edgeSymMode === 'kaleidoscope') && edgeDomainR === edgeDomainC && vr > vc) {
            continue;
          }
          applyPlaquetteOrbit(vr, vc);
        }
      }
    };

    const centerVs = plaquettePool.filter((p) => p.zone === 'center');
    const cardinalVs = plaquettePool.filter((p) => p.zone === 'cardinal');
    const cornerVs = plaquettePool.filter((p) => p.zone === 'corner');

    if (archetype === 'carpet_quatrefoil') {
      // Ref 4 style: corner ring + central double ring + cardinal quatrefoil + stepped border meander
      if (cornerVs.length) applyPlaquetteOrbit(1, 1);
      for (const p of centerVs) {
        if (pick([0, 1]) === 1 || p.vr === halfVR && p.vc === halfVC) applyPlaquetteOrbit(p.vr, p.vc);
      }
      for (const p of cardinalVs) {
        if (p.vc === halfVC || pick([0, 1, 2]) === 0) applyPlaquetteOrbit(p.vr, p.vc);
      }
      if (cornerVs.length > 1) {
        const extra = pick(cornerVs);
        applyPlaquetteOrbit(extra.vr, extra.vc);
      }
      if (circuitClosure < 0.95 && halfVC >= 3) {
        const d = Math.min(2, halfVR - 1);
        const exitCol = Math.min(edgeDomainC - 2, d + 2);
        applyBoundaryArcOrbit(d, d, exitCol);
      }
    } else if (archetype === 'interwoven_rects') {
      // Ref 2 style: overlapping rectangular loops creating degree-4 over-under crossings
      const rSpan = Math.max(2, halfVR - 1);
      const cSpan = Math.max(2, halfVC - 1);
      toggleRectOrbit(1, 2, rSpan, cSpan);
      if (halfVR >= 4 && halfVC >= 4) {
        toggleRectOrbit(2, 1, Math.min(halfVR, 4), Math.min(halfVC, 3));
      }
      if (centerVs.length) {
        const cp = centerVs[centerVs.length - 1];
        applyPlaquetteOrbit(cp.vr, cp.vc);
      }
      if (circuitClosure < 0.8) {
        applyBoundaryArcOrbit(1, 1, Math.min(edgeDomainC - 2, 2));
      }
    } else if (archetype === 'medallion_frame') {
      // Ref 1 & 3 style: central knot + cardinal loops + perimeter/corner frame
      for (const p of centerVs) applyPlaquetteOrbit(p.vr, p.vc);
      if (cardinalVs.length) {
        const cardPick = pick(cardinalVs);
        applyPlaquetteOrbit(cardPick.vr, cardPick.vc);
      }
      if (cornerVs.length) {
        const cPick = pick(cornerVs);
        applyPlaquetteOrbit(cPick.vr, cPick.vc);
      }
      if (circuitClosure < 0.95 && halfVC >= 2) {
        applyBoundaryArcOrbit(0, 0, Math.min(edgeDomainC - 2, 2));
      }
    } else {
      // Organic structured circuit
      for (const p of plaquettePool) {
        if (pick([0, 1]) === 1) applyPlaquetteOrbit(p.vr, p.vc);
      }
      if (circuitClosure < 0.9 && halfVC >= 2) {
        const d = Math.min(halfVR - 1, pick([0, 1, 2]));
        applyBoundaryArcOrbit(d, d, Math.min(edgeDomainC - 1, d + pick([1, 2])));
      }
    }

    // Controlled degree-4 weave density scaling: when circuitWeave is high, inject a crossing loop
    if (circuitWeave >= 0.5 && plaquettePool.length >= 4) {
      const midP = plaquettePool[Math.floor(plaquettePool.length / 2)];
      if (pick([0, 1, 2]) <= Math.round(circuitWeave * 2)) {
        applyPlaquetteOrbit(midP.vr, midP.vc);
      }
    }

    // Respect frozenCells boundary seeds: force edges adjacent to frozen cells to match their ports
    const frozenConstraintMask = new Map();
    for (const cell of actualCells) {
      if (!cell.override) continue;
      const topo = EdgeSignatures.getTileTopology(cell.override.baseTileId, cell.override.transform);
      const r = cell.actualRow;
      const c = cell.actualCol;
      if (c > 0 && !actualCells[indexByRC.get(`${r},${c - 1}`)].override) {
        H[r][c - 1] = topo.sidePorts.left.sideKind === 'PORT' ? 1 : 0;
      }
      if (c + 1 < C && !actualCells[indexByRC.get(`${r},${c + 1}`)].override) {
        H[r][c] = topo.sidePorts.right.sideKind === 'PORT' ? 1 : 0;
      }
      if (r > 0 && !actualCells[indexByRC.get(`${r - 1},${c}`)].override) {
        V[r - 1][c] = topo.sidePorts.top.sideKind === 'PORT' ? 1 : 0;
      }
      if (r + 1 < R && !actualCells[indexByRC.get(`${r + 1},${c}`)].override) {
        V[r][c] = topo.sidePorts.bottom.sideKind === 'PORT' ? 1 : 0;
      }
      frozenConstraintMask.set(`${r},${c}`, topo);
    }

    // Optionally open terminal branches when circuitClosure is low and grammar has terminals
    if (circuitClosure < 0.55 && primaryGrammar.terminals.length > 0) {
      for (let r = 0; r < R - 1; r++) {
        for (let c = 0; c < C - 1; c++) {
          if (H[r][c] === 1 && pick([0, 1, 2, 3]) === 0 && (1 - circuitClosure) > 0.45) {
            toggleEdgeInDomain(r, c, r, c + 1);
            break;
          }
        }
      }
    }

    // Helper: desired 4-side binary port mask for any grid cell (r, c)
    const getCellPortMask = (r, c) => ({
      left: c > 0 ? H[r][c - 1] : BL[r],
      right: c < C - 1 ? H[r][c] : BR[r],
      top: r > 0 ? V[r - 1][c] : BT[c],
      bottom: r < R - 1 ? V[r][c] : BB[c]
    });

    // Helper: score how well candidate tileId matches desired mask & role
    const matchCandidateToMask = (tileId, mask, gr, gc, allowSecondary, orientation = 'id') => {
      const topo = (!orientation || orientation === 'id')
        ? (catalog.byTileId.get(tileId) || EdgeSignatures.getTileTopology(tileId, 'id'))
        : EdgeSignatures.getTileTopology(tileId, orientation);
      const deg = mask.left + mask.right + mask.top + mask.bottom;
      if (topo.empty) {
        return deg === 0 ? (1 - circuitFocal) * 5 + 0.5 : -100;
      }

      const wantGrammar = (side) => mask[side] === 1;
      let sideMatches = 0;
      let primaryHits = 0;
      let secondaryHits = 0;
      let mismatches = 0;

      for (const side of EdgeSignatures.SIDES) {
        const sp = topo.sidePorts[side];
        const want = wantGrammar(side);
        if (want) {
          if (sp.sideKind === 'PORT') {
            if (sp.grammarKey === primaryKey) {
              sideMatches++;
              primaryHits++;
            } else if (allowSecondary && secondaryKey && sp.grammarKey === secondaryKey) {
              sideMatches++;
              secondaryHits++;
            } else {
              mismatches += 1.5;
            }
          } else if (sp.sideKind === 'WALL') {
            mismatches += 4;
          } else {
            mismatches += 5;
          }
        } else {
          if (sp.sideKind === 'NONE') {
            sideMatches++;
          } else if (sp.sideKind === 'WALL') {
            // Solid wall on inactive side is valid for double-stripes / edge-l-shape
            sideMatches += 0.85;
          } else {
            mismatches += 5;
          }
        }
      }

      let score = sideMatches * 10 - mismatches * 12;
      if (primaryHits > 0) score += 4;
      if (secondaryHits > 0) score += 1.5;

      // Semantic role bonuses
      if (deg === 4) {
        const preferAxis = (gr + gc) % 2 === 0 ? 'h' : 'v';
        if (topo.role === 'crossing' && topo.crossingKind === 'weave_explicit') {
          score += circuitWeave * 24 + (topo.overpassAxis === preferAxis ? 6 : 0);
        } else if (topo.canImplicitWeave) {
          score += circuitWeave * 18 + (topo.overpassAxis === preferAxis ? 6 : 0);
        } else if (topo.crossingKind === 'truchet_saddle') {
          score += 10 + (1 - circuitWeave) * 6;
        } else if (topo.crossingKind === 'cross_4way') {
          score += 8;
        }
      } else if (deg === 2) {
        if (topo.role === 'connector') {
          score += 8;
          if (topo.canImplicitWeave) score += 2;
        } else if (topo.role === 'crossing' && topo.crossingKind === 'truchet_saddle') {
          score += 2;
        }
      } else if (deg === 3) {
        if (topo.role === 'junction') score += 10;
      } else if (deg === 1) {
        if (topo.role === 'terminal') score += 12;
      } else if (deg === 0) {
        if (topo.role === 'focal') {
          // Convergent corner petal boost in 2x2 negative-space pockets
          if (topo.isCornerPetal) {
            const wantCorner = `${gr % 2 === 0 ? 'b' : 't'}${gc % 2 === 0 ? 'r' : 'l'}`;
            score += circuitFocal * 12 + (topo.petalCorner === wantCorner ? 8 : -2);
          } else {
            score += circuitFocal * 9;
          }
        }
      }

      // Custom tiles (tileId >= 85) receive subtle positive tie-break when matching well
      if (tileId >= 85 && mismatches === 0) {
        score += 2.5 + variability * 2;
      }
      return score;
    };

    // Assign every non-locked canonical variable by best structural fit + variability sampling
    for (let varIndex = 0; varIndex < variables.length; varIndex++) {
      const v = variables[varIndex];
      if (lockedVars.has(varIndex)) continue;
      // Locate the canonical cell (orientation === 'id') for this variable
      let canonCell = null;
      for (const cell of actualCells) {
        if (cell.varIndex === varIndex && cell.orientation === 'id') {
          canonCell = cell;
          break;
        }
      }
      if (!canonCell) canonCell = actualCells.find((c) => c.varIndex === varIndex);
      if (!canonCell) continue;

      const mask = getCellPortMask(canonCell.actualRow, canonCell.actualCol);
      const scored = [];
      for (const cand of v.candidates) {
        const s = matchCandidateToMask(
          cand,
          mask,
          canonCell.actualRow,
          canonCell.actualCol,
          Boolean(secondaryKey),
          canonCell.orientation
        );
        scored.push({ cand, score: s });
      }
      scored.sort((a, b) => b.score - a.score || a.cand - b.cand);
      if (scored.length > 0) {
        const top = scored[0].score;
        const tol = variability > 0 ? 1.5 + variability * 4.5 : 0.25;
        const pool = scored.filter((e) => e.score >= top - tol).map((e) => e.cand);
        v.tileId = pick(pool.length ? pool : [scored[0].cand]);
      }
    }

    // Local polishing pass (2 sweeps) using EdgeSignatures.scoreSide to heal any imperfect boundary/restricted seams
    const polishEdges = [];
    for (const cell of actualCells) {
      const right = indexByRC.get(`${cell.actualRow},${cell.actualCol + 1}`);
      if (right !== undefined) polishEdges.push({ a: cell.index, sideA: 'right', b: right, sideB: 'left' });
      const bottom = indexByRC.get(`${cell.actualRow + 1},${cell.actualCol}`);
      if (bottom !== undefined) polishEdges.push({ a: cell.index, sideA: 'bottom', b: bottom, sideB: 'top' });
    }
    const varCells = Array.from({ length: variables.length }, () => []);
    for (const cell of actualCells) varCells[cell.varIndex].push(cell.index);
    const varEdges = Array.from({ length: variables.length }, () => []);
    for (let ei = 0; ei < polishEdges.length; ei++) {
      const e = polishEdges[ei];
      const va = actualCells[e.a].varIndex;
      const vb = actualCells[e.b].varIndex;
      varEdges[va].push(ei);
      if (vb !== va) varEdges[vb].push(ei);
    }

    const profiles = actualCells.map((cell) => {
      const baseId = cell.override ? cell.override.baseTileId : variables[cell.varIndex].tileId;
      const tr = cell.override ? cell.override.transform : cell.orientation;
      return EdgeSignatures.getOrientedProfile(baseId, tr);
    });

    for (let pass = 0; pass < 2; pass++) {
      let improvedAny = false;
      for (let vi = 0; vi < variables.length; vi++) {
        if (lockedVars.has(vi) || varEdges[vi].length === 0) continue;
        // Skip variables that already have near-perfect seams across all adjacent edges
        let curScore = 0;
        for (const ei of varEdges[vi]) {
          const e = polishEdges[ei];
          curScore += EdgeSignatures.scoreSide(profiles[e.a].sides[e.sideA], profiles[e.b].sides[e.sideB]);
        }
        if (curScore >= varEdges[vi].length * 0.92) continue;

        let bestCand = variables[vi].tileId;
        let bestScore = curScore;
        const cells = varCells[vi];
        const candList = variables[vi].candidates.slice(0, 32);
        for (const cand of candList) {
          if (cand === variables[vi].tileId) continue;
          const topo = catalog.byTileId.get(cand) || EdgeSignatures.getTileTopology(cand, 'id');
          // Reject structural mismatch with non-empty tangential artifacts unless needed
          if (topo.role === 'crossing' && !topo.grammarKeys.includes(primaryKey) && cand < 85) continue;
          const candProfs = new Map();
          for (const ci of cells) {
            const c = actualCells[ci];
            candProfs.set(ci, c.override
              ? profiles[ci]
              : EdgeSignatures.getOrientedProfile(cand, c.orientation));
          }
          let s = 0;
          for (const ei of varEdges[vi]) {
            const e = polishEdges[ei];
            const pa = candProfs.get(e.a) || profiles[e.a];
            const pb = candProfs.get(e.b) || profiles[e.b];
            s += EdgeSignatures.scoreSide(pa.sides[e.sideA], pb.sides[e.sideB]);
          }
          if (s > bestScore + 0.05) {
            bestScore = s;
            bestCand = cand;
          }
        }
        if (bestCand !== variables[vi].tileId) {
          variables[vi].tileId = bestCand;
          for (const ci of cells) {
            const c = actualCells[ci];
            if (!c.override) profiles[ci] = EdgeSignatures.getOrientedProfile(bestCand, c.orientation);
          }
          improvedAny = true;
        }
      }
      if (!improvedAny) break;
    }

    const mosaic = materializeMosaicFromGraph(
      rows, cols, subdivision, gridSymmetryMode, blockSymmetryMode, graph
    );
    mosaic.generationMode = 'circuits';
    mosaic.edgeMatch = true;
    mosaic.edgeVariability = variability;
    mosaic.circuitClosure = circuitClosure;
    mosaic.circuitWeave = circuitWeave;
    mosaic.circuitFocal = circuitFocal;

    if (frozen.size) {
      applyFrozenCells(mosaic, frozen);
    }
    mosaic.edgeMatchStats = computeMosaicEdgeStats(mosaic, EdgeSignatures);
    return mosaic;
  }

  /**
   * Builds the full mosaic state for the given configuration.
   */
  function generateMosaic(config, randomPick, frozenCells) {
    const mode = config && config.generationMode;
    if (mode === 'circuits') {
      return generateCircuitsMosaic(config, randomPick, frozenCells);
    }
    if (mode === 'edge_match' || (!mode && config && config.edgeMatch)) {
      return generateEdgeMatchedMosaic(config, randomPick, frozenCells);
    }
    const rows = Math.max(1, parseInt(config.rows, 10) || 4);
    const cols = Math.max(1, parseInt(config.cols, 10) || 4);
    const subdivision = Math.max(1, Math.min(4, parseInt(config.subdivision, 10) || 2));
    const gridSymmetryMode = config.gridSymmetryMode || 'mandala_d4';
    const effectiveBlockSymmetry = config.syncBlockSymmetry
      ? gridSymmetryMode
      : (config.blockSymmetryMode || 'mandala_d4');
    const allowedTiles = Array.isArray(config.allowedTiles) ? config.allowedTiles : [];
    const pick = typeof randomPick === 'function'
      ? randomPick
      : (arr) => arr[Math.floor(Math.random() * arr.length)];

    if (effectiveBlockSymmetry === 'none') {
      const graph = buildSymmetryVariableGraph(
        rows, cols, subdivision, gridSymmetryMode, effectiveBlockSymmetry, allowedTiles, pick
      );
      const mosaic = materializeMosaicFromGraph(
        rows, cols, subdivision, gridSymmetryMode, effectiveBlockSymmetry, graph
      );
      mosaic.generationMode = 'classic';
      return mosaic;
    }

    const sourceBlocks = new Map();
    const orbitIds = new Map();
    let nextOrbitId = 1;

    // Pass 1: Identify all canonical source cells in the grid and generate their base blocks
    const cellRelations = Array.from({ length: rows }, () => new Array(cols).fill(null));

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const rel = resolveCellSymmetry(r, c, rows, cols, gridSymmetryMode);
        cellRelations[r][c] = rel;
        const key = `${rel.sourceRow},${rel.sourceCol}`;

        if (!orbitIds.has(key)) {
          orbitIds.set(key, nextOrbitId++);
        }
        if (rel.isSource && !sourceBlocks.has(key)) {
          const block = generateSourceBlock(subdivision, effectiveBlockSymmetry, allowedTiles, randomPick);
          sourceBlocks.set(key, block);
        }
      }
    }

    // Fallback if any source cell wasn't visited as isSource (safety guard)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const rel = cellRelations[r][c];
        const key = `${rel.sourceRow},${rel.sourceCol}`;
        if (!sourceBlocks.has(key)) {
          sourceBlocks.set(
            key,
            generateSourceBlock(subdivision, effectiveBlockSymmetry, allowedTiles, randomPick)
          );
        }
      }
    }

    // Pass 2: Build every cell of the grid by transforming its canonical source block
    const grid = Array.from({ length: rows }, () => new Array(cols).fill(null));
    const blocksFlat = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const rel = cellRelations[r][c];
        const key = `${rel.sourceRow},${rel.sourceCol}`;
        const srcBlock = sourceBlocks.get(key);
        const orbitId = orbitIds.get(key);

        const transformedBlock = rel.transformFromSource === 'id'
          ? srcBlock
          : transformBlock(srcBlock, rel.transformFromSource);

        const blockInstance = {
          row: r,
          col: c,
          index: r * cols + c,
          orbitId,
          sourceRow: rel.sourceRow,
          sourceCol: rel.sourceCol,
          isCanonicalSource: rel.isSource,
          transformFromSource: rel.transformFromSource,
          subtilesPerSide: transformedBlock.subtilesPerSide,
          subdivision: transformedBlock.subdivision,
          cells: transformedBlock.cells
        };

        grid[r][c] = blockInstance;
        blocksFlat.push(blockInstance);
      }
    }

    return {
      rows,
      cols,
      subdivision,
      subtilesPerSide: subdivision * 2,
      gridSymmetryMode,
      blockSymmetryMode: effectiveBlockSymmetry,
      totalOrbits: nextOrbitId - 1,
      grid,
      blocks: blocksFlat
    };
  }

  /**
   * Applies frozen cells map onto an existing mosaic grid.
   * Discards any coordinates outside current grid bounds and returns sanitized Map.
   */
  function applyFrozenCells(mosaicData, frozenCells) {
    if (!mosaicData || !frozenCells) return frozenCells;
    const N = mosaicData.subtilesPerSide;
    for (const [key, cellData] of frozenCells.entries()) {
      const parts = key.split(',').map(Number);
      if (parts.length === 4) {
        const [r, c, subR, subC] = parts;
        if (r < mosaicData.rows && c < mosaicData.cols && subR < N && subC < N) {
          const targetCell = mosaicData.grid[r]?.[c]?.cells[subR]?.[subC];
          if (targetCell) {
            targetCell.baseTileId = cellData.baseTileId;
            targetCell.transform = cellData.transform;
            targetCell.tileId = cellData.tileId;
          }
        } else {
          frozenCells.delete(key);
        }
      } else {
        frozenCells.delete(key);
      }
    }
    return frozenCells;
  }

  /**
   * Generates a mosaic with frozen cells applied as a single atomic operation.
   */
  function generateMosaicWithFrozen(config, randomPick, frozenCells) {
    const mosaic = generateMosaic(config, randomPick, frozenCells);
    const mode = config && config.generationMode;
    const isEdgeOrCircuits = mode === 'edge_match' || mode === 'circuits' || (!mode && config && config.edgeMatch);
    if (!isEdgeOrCircuits && frozenCells && frozenCells.size) {
      applyFrozenCells(mosaic, frozenCells);
    }
    return mosaic;
  }

  /**
   * Renders the mosaic onto a p5.js context or SimpleSVG vector context.
   */
  function renderMosaicToContext(ctx, mosaicData, layoutConfig) {
    const canvasW = layoutConfig.width;
    const canvasH = layoutConfig.height;
    const margin = Math.max(0, Number(layoutConfig.margin) || 0);
    const paddingRatio = Math.max(0, Math.min(0.35, Number(layoutConfig.paddingRatio ?? 0.05)));
    const bgColor = layoutConfig.bgColor || '#0c0c0e';
    const fgColor = layoutConfig.fgColor || '#e2e0dc';

    ctx.background(bgColor);

    if (!mosaicData || !Array.isArray(mosaicData.blocks) || mosaicData.blocks.length === 0) {
      return;
    }

    const drawW = canvasW - margin * 2;
    const drawH = canvasH - margin * 2;
    if (drawW <= 0 || drawH <= 0) return;

    const blockW = drawW / mosaicData.cols;
    const blockH = drawH / mosaicData.rows;
    const N = mosaicData.subtilesPerSide;
    const subW = blockW / N;
    const subH = blockH / N;
    const subPadding = Math.min(subW, subH) * paddingRatio;

    for (const block of mosaicData.blocks) {
      const blockLeft = margin + block.col * blockW;
      const blockTop = margin + block.row * blockH;

      for (let sr = 0; sr < N; sr++) {
        for (let sc = 0; sc < N; sc++) {
          const cell = block.cells[sr][sc];
          if (!cell) continue;
          const baseRenderer = TILE_RENDERERS[cell.baseTileId] || TILE_RENDERERS[cell.tileId];
          if (!baseRenderer) continue;

          const centerX = blockLeft + (sc + 0.5) * subW;
          const centerY = blockTop + (sr + 0.5) * subH;
          const d4Meta = D4_METADATA[cell.transform] || D4_METADATA.id;
          const drawSubW = d4Meta.swapsAxes ? subH : subW;
          const drawSubH = d4Meta.swapsAxes ? subW : subH;

          ctx.push();
          ctx.translate(centerX, centerY);
          applyD4ToContext(ctx, cell.transform);
          baseRenderer(ctx, drawSubW, drawSubH, subPadding, fgColor);
          ctx.pop();
        }
      }
    }
  }

  /**
   * Draws Illustrator-style non-printing guides & orbit overlays onto the main p5 canvas.
   */
  function renderGuidesAndOverlays(p, mosaicData, layoutConfig, guideOptions, hoveredCell) {
    if (!mosaicData) return;

    const canvasW = layoutConfig.width;
    const canvasH = layoutConfig.height;
    const margin = Math.max(0, Number(layoutConfig.margin) || 0);
    const drawW = canvasW - margin * 2;
    const drawH = canvasH - margin * 2;
    if (drawW <= 0 || drawH <= 0) return;

    const blockW = drawW / mosaicData.cols;
    const blockH = drawH / mosaicData.rows;
    const N = mosaicData.subtilesPerSide;
    const subW = blockW / N;
    const subH = blockH / N;

    p.push();

    // 1. Subtile guides match the major block guides in opacity and line weight.
    if (guideOptions.showSubtileGrid) {
      p.stroke(0, 210, 255, 165);
      p.strokeWeight(1.5);
      for (let r = 0; r <= mosaicData.rows * N; r++) {
        const y = margin + r * subH;
        p.line(margin, y, margin + drawW, y);
      }
      for (let c = 0; c <= mosaicData.cols * N; c++) {
        const x = margin + c * subW;
        p.line(x, margin, x, margin + drawH);
      }
    }

    // 2. Quadrant & Block boundaries
    if (guideOptions.showBlockGrid) {
      // Quadrant midlines inside each block (dashed feel via lower alpha)
      p.stroke(170, 140, 255, 70);
      p.strokeWeight(1);
      for (let r = 0; r < mosaicData.rows; r++) {
        const midY = margin + (r + 0.5) * blockH;
        p.line(margin, midY, margin + drawW, midY);
      }
      for (let c = 0; c < mosaicData.cols; c++) {
        const midX = margin + (c + 0.5) * blockW;
        p.line(midX, margin, midX, margin + drawH);
      }

      // Major Block (Supertile) boundaries
      p.stroke(170, 140, 255, 165);
      p.strokeWeight(1.5);
      p.noFill();
      p.rect(margin, margin, drawW, drawH);

      for (let r = 1; r < mosaicData.rows; r++) {
        const y = margin + r * blockH;
        p.line(margin, y, margin + drawW, y);
      }
      for (let c = 1; c < mosaicData.cols; c++) {
        const x = margin + c * blockW;
        p.line(x, margin, x, margin + drawH);
      }
    }

    // 3. Global Symmetry Axes (Illustrator Magenta/Amber guide lines)
    if (guideOptions.showSymmetryAxes) {
      const sym = mosaicData.gridSymmetryMode;
      const cx = margin + drawW / 2;
      const cy = margin + drawH / 2;

      p.strokeWeight(1.75);
      p.stroke(255, 64, 129, 210);
      p.line(cx, margin, cx, margin + drawH);
      p.line(margin, cy, margin + drawW, cy);

      // Diagonal axes for Mandala D4 (when square grid)
      if ((sym === 'mandala_d4' || sym === 'kaleidoscope') && mosaicData.rows === mosaicData.cols) {
        p.stroke(255, 180, 0, 175);
        p.strokeWeight(1.25);
        p.line(margin, margin, margin + drawW, margin + drawH);
        p.line(margin + drawW, margin, margin, margin + drawH);
      }

      // Center pivot marker
      p.fill(255, 64, 129, 240);
      p.noStroke();
      p.circle(cx, cy, 7);
      p.noFill();
      p.stroke(255, 255, 255, 200);
      p.strokeWeight(1);
      p.circle(cx, cy, 12);
    }

    // 4. Hover Orbit Highlight (highlights hovered block + its symmetry orbit siblings)
    if (hoveredCell && guideOptions.highlightHoverOrbit && !guideOptions.isEditTool) {
      const hoveredBlock = mosaicData.grid[hoveredCell.row]?.[hoveredCell.col];
      if (hoveredBlock) {
        for (const block of mosaicData.blocks) {
          if (block.orbitId !== hoveredBlock.orbitId) continue;
          const bx = margin + block.col * blockW;
          const by = margin + block.row * blockH;
          const isHovered = block.row === hoveredCell.row && block.col === hoveredCell.col;

          p.noFill();
          p.stroke(isHovered ? p.color(255, 180, 50, 245) : p.color(0, 210, 255, 190));
          p.strokeWeight(isHovered ? 2.5 : 1.75);
          p.rect(bx + 1, by + 1, blockW - 2, blockH - 2, 3);
        }
      }
    }

    // 5. Orbit & Orientation Badges ([1,2,1][2,3,2][1,2,1] visualizer)
    if (guideOptions.showOrbitBadges) {
      p.textAlign(p.CENTER, p.CENTER);
      for (const block of mosaicData.blocks) {
        const cx = margin + (block.col + 0.5) * blockW;
        const cy = margin + (block.row + 0.5) * blockH;
        const rgb = ORBIT_COLORS[(block.orbitId - 1) % ORBIT_COLORS.length];
        const meta = D4_METADATA[block.transformFromSource] || D4_METADATA.id;

        const badgeW = Math.min(blockW * 0.78, 64);
        const badgeH = Math.min(blockH * 0.48, 30);

        p.fill(14, 15, 19, 215);
        p.stroke(rgb[0], rgb[1], rgb[2], 225);
        p.strokeWeight(1.5);
        p.rectMode(p.CENTER);
        p.rect(cx, cy, badgeW, badgeH, 6);

        p.noStroke();
        p.fill(rgb[0], rgb[1], rgb[2], 255);
        p.textSize(Math.max(10, Math.min(13, badgeH * 0.45)));
        p.textStyle(p.BOLD);
        p.text(`${block.orbitId} ${meta.short}`, cx, cy + 0.5);
      }
      p.rectMode(p.CORNER);
    }

    // 6. Frozen Subtiles Overlay
    if (guideOptions.frozenCells && guideOptions.frozenCells.size > 0) {
      p.rectMode(p.CORNER);
      for (const [key] of guideOptions.frozenCells.entries()) {
        const parts = key.split(',').map(Number);
        if (parts.length !== 4) continue;
        const [r, c, subR, subC] = parts;
        if (r >= mosaicData.rows || c >= mosaicData.cols || subR >= N || subC >= N) continue;
        const x = margin + c * blockW + subC * subW;
        const y = margin + r * blockH + subR * subH;

        p.fill(6, 182, 212, 40);
        p.stroke(6, 182, 212, 190);
        p.strokeWeight(1);
        p.rect(x + 0.5, y + 0.5, subW - 1, subH - 1, 1);

        if (subW >= 12 && subH >= 12) {
          const cx = x + subW / 2;
          const cy = y + subH / 2;
          p.stroke(6, 182, 212, 210);
          p.strokeWeight(1.2);
          const r = Math.min(subW, subH) * 0.22;
          p.line(cx - r, cy, cx + r, cy);
          p.line(cx, cy - r, cx, cy + r);
          const d = r * 0.7071;
          p.line(cx - d, cy - d, cx + d, cy + d);
          p.line(cx - d, cy + d, cx + d, cy - d);
        }
      }
    }

    // 7. Freeze Tool Hover Preview
    if (guideOptions.isFreezeTool && Array.isArray(guideOptions.freezeHoverPlacements) && guideOptions.freezeHoverPlacements.length > 0) {
      p.rectMode(p.CORNER);
      const isUnfreeze = guideOptions.freezeHoverMode === 'unfreeze';
      const rgb = isUnfreeze ? [245, 158, 11] : [6, 182, 212];
      for (const pCell of guideOptions.freezeHoverPlacements) {
        if (pCell.row >= mosaicData.rows || pCell.col >= mosaicData.cols || pCell.subRow >= N || pCell.subCol >= N) continue;
        const x = margin + pCell.col * blockW + pCell.subCol * subW;
        const y = margin + pCell.row * blockH + pCell.subRow * subH;
        p.fill(rgb[0], rgb[1], rgb[2], 75);
        p.stroke(rgb[0], rgb[1], rgb[2], 240);
        p.strokeWeight(1.5);
        p.rect(x + 0.5, y + 0.5, subW - 1, subH - 1, 2);
      }
    }

    p.pop();
  }

  /**
   * Computes internal block symmetry targets for (subRow, subCol) inside an N x N block.
   */
  function resolveInternalBlockSubtileTargets(subRow, subCol, N, blockSymmetryMode) {
    const blockTransforms = getAllowedTransformsForSymmetry(blockSymmetryMode, N, N);
    const seen = new Set();
    const list = [];

    for (const gBlock of blockTransforms) {
      const [sr, sc] = transformGridCoords(subRow, subCol, N, N, gBlock);
      const key = `${sr},${sc}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        subRow: sr,
        subCol: sc,
        relTransform: gBlock,
        isAnchorSubtile: sr === subRow && sc === subCol
      });
    }
    return list;
  }


  /**
   * Creates a uniform H x W Supertile / Brush pattern filled with (baseTileId, transform).
   */
  function createSupertilePattern(rows, cols, baseTileId = 2, transform = 'id') {
    const H = Math.max(1, parseInt(rows, 10) || 1);
    const W = Math.max(1, parseInt(cols, 10) || 1);
    const tileId = getTransformedTileId(baseTileId, transform || 'id');
    const cells = Array.from({ length: H }, () =>
      Array.from({ length: W }, () => ({
        baseTileId,
        tileId,
        transform: transform || 'id'
      }))
    );
    return {
      rows: H,
      cols: W,
      cells
    };
  }

  /**
   * Resizes an existing Supertile pattern to (newRows x newCols), preserving overlapping cells.
   */
  function resizeSupertilePattern(prevPattern, newRows, newCols, fillBaseTileId = 2, fillTransform = 'id') {
    const H = Math.max(1, parseInt(newRows, 10) || 1);
    const W = Math.max(1, parseInt(newCols, 10) || 1);
    const defaultTileId = getTransformedTileId(fillBaseTileId, fillTransform || 'id');

    const cells = Array.from({ length: H }, (_, r) =>
      Array.from({ length: W }, (__, c) => {
        const prev = prevPattern?.cells?.[r]?.[c];
        if (prev) {
          return {
            baseTileId: prev.baseTileId,
            tileId: prev.tileId,
            transform: prev.transform || 'id'
          };
        }
        return {
          baseTileId: fillBaseTileId,
          tileId: defaultTileId,
          transform: fillTransform || 'id'
        };
      })
    );

    return {
      rows: H,
      cols: W,
      cells
    };
  }

  /**
   * Applies internal D4 symmetry (e.g. mandala_d4, rotational_c4, bilateral_d2)
   * from the top-left canonical cells of a Supertile pattern to all its cells.
   */
  function symmetrizeSupertilePattern(pattern, symmetryMode = 'mandala_d4') {
    if (!pattern || !pattern.cells) return pattern;
    const H = pattern.rows;
    const W = pattern.cols;
    const nextCells = Array.from({ length: H }, () => new Array(W));

    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const rel = resolveCellSymmetry(r, c, H, W, symmetryMode);
        const srcCell = pattern.cells[rel.sourceRow]?.[rel.sourceCol] || {
          baseTileId: 0,
          tileId: 0,
          transform: 'id'
        };
        const composed = composeD4(rel.transformFromSource, srcCell.transform || 'id');
        nextCells[r][c] = {
          baseTileId: srcCell.baseTileId,
          tileId: getTransformedTileId(srcCell.baseTileId, composed),
          transform: composed
        };
      }
    }

    return {
      ...pattern,
      rows: H,
      cols: W,
      cells: nextCells
    };
  }

  /** Transient freehand selection in global cell coordinates. */
  function createRegionGesture(shape, rows, cols, diameter = 1) {
    return {shape, rows, cols, radius: Math.max(0.5, diameter / 2), points: [], cells: new Set(),
      minGR: rows, minGC: cols, maxGR: -1, maxGC: -1};
  }

  function segmentDistance(x, y, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x-a.x)*dx + (y-a.y)*dy) / (dx*dx + dy*dy || 1)));
    return Math.hypot(x-a.x-t*dx, y-a.y-t*dy);
  }

  function extendRegionGesture(gesture, x, y) {
    const previous = gesture.points[gesture.points.length-1] || {x,y};
    if (gesture.points.length && Math.hypot(x-previous.x, y-previous.y) < 0.025) return;
    gesture.points.push({x,y});
    const add = (r,c) => {
      if (r<0 || c<0 || r>=gesture.rows || c>=gesture.cols) return;
      gesture.cells.add(`${r},${c}`);
      gesture.minGR = Math.min(gesture.minGR,r); gesture.maxGR = Math.max(gesture.maxGR,r);
      gesture.minGC = Math.min(gesture.minGC,c); gesture.maxGC = Math.max(gesture.maxGC,c);
    };
    if (gesture.shape === 'brush') {
      const radius = gesture.radius;
      for (let r=Math.max(0,Math.floor(Math.min(previous.y,y)-radius));r<Math.min(gesture.rows,Math.ceil(Math.max(previous.y,y)+radius));r++) {
        for (let c=Math.max(0,Math.floor(Math.min(previous.x,x)-radius));c<Math.min(gesture.cols,Math.ceil(Math.max(previous.x,x)+radius));c++) {
          if (segmentDistance(c+.5,r+.5,previous,{x,y})<=radius) add(r,c);
        }
      }
      add(Math.floor(y),Math.floor(x));
    } else {
      add(Math.floor(y),Math.floor(x));
    }
  }

  function getRegionGestureCells(gesture) {
    if (!gesture) return [];
    if (gesture.shape === 'brush') return [...gesture.cells].map(key=>{const [gr,gc]=key.split(',').map(Number);return {gr,gc};});
    return [];
  }

  function mergeRegionSelections(mosaicData, previous, added) {
    if (!previous) return added;
    const minR=Math.min(previous.minGlobalRow,added.minGlobalRow), minC=Math.min(previous.minGlobalCol,added.minGlobalCol);
    const maxR=Math.max(previous.minGlobalRow+previous.rows-1,added.minGlobalRow+added.rows-1);
    const maxC=Math.max(previous.minGlobalCol+previous.cols-1,added.minGlobalCol+added.cols-1);
    const merged=captureSubtileRegion(mosaicData,minR,minC,maxR,maxC);
    const includes=(pattern,r,c)=>Boolean(pattern.cells[r-pattern.minGlobalRow]?.[c-pattern.minGlobalCol]);
    for(let y=0;y<merged.rows;y++) for(let x=0;x<merged.cols;x++) {
      const r=merged.minGlobalRow+y,c=merged.minGlobalCol+x;
      if(!includes(previous,r,c) && !includes(added,r,c)) merged.cells[y][x]=null;
    }
    return merged;
  }

  function captureSubtileRegion(mosaicData, gr0, gc0, gr1, gc1) {
    if (!mosaicData) return null;
    const N = mosaicData.subtilesPerSide;
    const totalRows = mosaicData.rows * N;
    const totalCols = mosaicData.cols * N;

    const minGR = Math.max(0, Math.min(totalRows - 1, Math.min(gr0, gr1)));
    const maxGR = Math.max(0, Math.min(totalRows - 1, Math.max(gr0, gr1)));
    const minGC = Math.max(0, Math.min(totalCols - 1, Math.min(gc0, gc1)));
    const maxGC = Math.max(0, Math.min(totalCols - 1, Math.max(gc0, gc1)));

    const patRows = maxGR - minGR + 1;
    const patCols = maxGC - minGC + 1;
    if (patRows <= 0 || patCols <= 0) return null;

    const cells = Array.from({ length: patRows }, (_, pr) =>
      Array.from({ length: patCols }, (__, pc) => {
        const gr = minGR + pr;
        const gc = minGC + pc;
        const br = Math.floor(gr / N);
        const bc = Math.floor(gc / N);
        const sr = gr % N;
        const sc = gc % N;
        const cell = mosaicData.grid[br]?.[bc]?.cells[sr]?.[sc];
        return cell
          ? {
              baseTileId: cell.baseTileId,
              tileId: cell.tileId,
              transform: cell.transform || 'id'
            }
          : { baseTileId: 0, tileId: 0, transform: 'id' };
      })
    );

    return {
      minGlobalRow: minGR,
      minGlobalCol: minGC,
      maxGlobalRow: maxGR,
      maxGlobalCol: maxGC,
      rows: patRows,
      cols: patCols,
      subtilesPerSide: N,
      cells
    };
  }

  /**
   * Captures a full block (Supertile) at (row, col) as a Clone Pattern.
   */
  function captureBlockPattern(mosaicData, row, col) {
    if (!mosaicData) return null;
    const N = mosaicData.subtilesPerSide;
    return captureSubtileRegion(
      mosaicData,
      row * N,
      col * N,
      (row + 1) * N - 1,
      (col + 1) * N - 1
    );
  }

  /**
   * Transforms a rectangular Clone / Supertile Pattern (H x W subtiles) by any D4 transform key.
   */
  function transformClonePattern(stampPattern, transformKey = 'id') {
    if (!stampPattern || !stampPattern.cells) return null;
    if (!transformKey || transformKey === 'id') return stampPattern;

    const H = stampPattern.rows;
    const W = stampPattern.cols;
    const meta = D4_METADATA[transformKey] || D4_METADATA.id;
    const outRows = meta.swapsAxes ? W : H;
    const outCols = meta.swapsAxes ? H : W;

    const outCells = Array.from({ length: outRows }, () => new Array(outCols));

    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const srcCell = stampPattern.cells[r][c];
        const [tr, tc] = transformGridCoords(r, c, H, W, transformKey);
        if (!srcCell) { outCells[tr][tc] = null; continue; }
        const nextTransform = composeD4(transformKey, srcCell.transform || 'id');
        const nextTileId = getTransformedTileId(srcCell.baseTileId, nextTransform);
        if (tr >= 0 && tr < outRows && tc >= 0 && tc < outCols) {
          outCells[tr][tc] = {
            baseTileId: srcCell.baseTileId,
            tileId: nextTileId,
            transform: nextTransform
          };
        }
      }
    }

    return {
      ...stampPattern,
      rows: outRows,
      cols: outCols,
      cells: outCells
    };
  }

  /**
   * Resolves all target subtile placements when stamping/painting `stampPattern` at `hitCell`
   * under the active D4 `scopeMode` and `stampTransform`.
   * Supports `options = { snapToBlock, canvasCenterSymmetry, explicitStartGR, explicitStartGC }`.
   */
  function resolveStampRegionPlacements(
    mosaicData,
    stampPattern,
    hitCell,
    scopeMode,
    stampTransform = 'id',
    options = {}
  ) {
    if (!mosaicData || !stampPattern || !hitCell) {
      return { placements: [], anchorBounds: null };
    }

    const N = mosaicData.subtilesPerSide;
    const totalR = mosaicData.rows * N;
    const totalC = mosaicData.cols * N;

    const transformedPat = transformClonePattern(stampPattern, stampTransform || 'id');
    if (!transformedPat) return { placements: [], anchorBounds: null };

    const H = transformedPat.rows;
    const W = transformedPat.cols;

    let startGR;
    let startGC;
    if (Number.isInteger(options.explicitStartGR) && Number.isInteger(options.explicitStartGC)) {
      startGR = options.explicitStartGR;
      startGC = options.explicitStartGC;
    } else if (options.snapToBlock) {
      startGR = hitCell.row * N;
      startGC = hitCell.col * N;
    } else {
      const anchorGR = hitCell.row * N + hitCell.subRow;
      const anchorGC = hitCell.col * N + hitCell.subCol;
      startGR = anchorGR - Math.floor((H - 1) / 2);
      startGC = anchorGC - Math.floor((W - 1) / 2);
    }

    const anchorBounds = {
      minGR: startGR,
      minGC: startGC,
      maxGR: startGR + H - 1,
      maxGC: startGC + W - 1,
      rows: H,
      cols: W
    };

    // Collect valid anchor cells
    const anchorCells = [];
    for (let pr = 0; pr < H; pr++) {
      for (let pc = 0; pc < W; pc++) {
        const gr = startGR + pr;
        const gc = startGC + pc;
        if (gr < 0 || gr >= totalR || gc < 0 || gc >= totalC) continue;
        const c = transformedPat.cells[pr][pc];
        if (!c) continue;
        anchorCells.push({
          gr,
          gc,
          baseTileId: c.baseTileId,
          tileId: c.tileId,
          transform: c.transform || 'id',
          sourceGR: c.sourceGR,
          sourceGC: c.sourceGC
        });
      }
    }

    const cellMap = new Map();
    const putPlacement = (gr, gc, baseTileId, transform, isAnchor, anchorCell, scopeTransform = 'id') => {
      if (gr < 0 || gr >= totalR || gc < 0 || gc >= totalC) return;
      let sourcePosition = null;
      if (options.rotateExisting && anchorCell) {
        // Transform the source-to-destination displacement, including translated
        // block copies. Read each replica's current cells instead of stamping
        // the anchor's artwork over edits made in that replica.
        const [sr, sc] = transformGridCoords(anchorCell.sourceGR, anchorCell.sourceGC, totalR, totalC, scopeTransform);
        const [dr, dc] = transformGridCoords(anchorCell.gr, anchorCell.gc, totalR, totalC, scopeTransform);
        const sourceGR = gr + sr - dr;
        const sourceGC = gc + sc - dc;
        const source = mosaicData.grid[Math.floor(sourceGR / N)]?.[Math.floor(sourceGC / N)]
          ?.cells[sourceGR % N]?.[sourceGC % N];
        if (!source) return;
        sourcePosition = { sourceGR, sourceGC };
        const familyOnly = options.rotateExisting.familyOnly;
        baseTileId = familyOnly ? getNextTileInFamily(source.baseTileId, options.rotateExisting.step) : source.baseTileId;
        const localRotation = composeD4(scopeTransform,
          composeD4(options.rotateExisting.rotation, invertD4(scopeTransform)));
        transform = familyOnly ? (source.transform || 'id') : composeD4(localRotation, source.transform || 'id');
      }
      const key = `${gr},${gc}`;
      const existing = cellMap.get(key);
      if (existing) {
        if (isAnchor && !existing.isAnchor) {
          existing.isAnchor = true;
          existing.baseTileId = baseTileId;
          existing.transform = transform;
          existing.tileId = getTransformedTileId(baseTileId, transform);
          if (sourcePosition) Object.assign(existing, sourcePosition);
        }
        return;
      }
      cellMap.set(key, {
        gr,
        gc,
        row: Math.floor(gr / N),
        col: Math.floor(gc / N),
        subRow: gr % N,
        subCol: gc % N,
        baseTileId,
        transform,
        tileId: getTransformedTileId(baseTileId, transform),
        isAnchor: Boolean(isAnchor),
        ...(sourcePosition || {})
      });
    };

    if (scopeMode === 'single') {
      for (const ac of anchorCells) {
        putPlacement(ac.gr, ac.gc, ac.baseTileId, ac.transform, true, ac);
      }
      return { placements: Array.from(cellMap.values()), anchorBounds };
    }

    if (scopeMode === 'same_tile') {
      if (anchorCells.length === 1) {
        const ac = anchorCells[0];
        const hoveredCell = mosaicData.grid[hitCell.row]?.[hitCell.col]?.cells[hitCell.subRow]?.[hitCell.subCol];
        const matchTileId = hoveredCell ? hoveredCell.tileId : null;
        if (matchTileId !== null) {
          for (let br = 0; br < mosaicData.rows; br++) {
            for (let bc = 0; bc < mosaicData.cols; bc++) {
              for (let sr = 0; sr < N; sr++) {
                for (let sc = 0; sc < N; sc++) {
                  const cell = mosaicData.grid[br][bc].cells[sr][sc];
                  if (cell && cell.tileId === matchTileId) {
                    const gr = br * N + sr;
                    const gc = bc * N + sc;
                    const isAnc = br === hitCell.row && bc === hitCell.col && sr === hitCell.subRow && sc === hitCell.subCol;
                    putPlacement(gr, gc, ac.baseTileId, ac.transform, isAnc, ac);
                  }
                }
              }
            }
          }
          return { placements: Array.from(cellMap.values()), anchorBounds };
        }
      }
      // If multi-cell pattern in same_tile mode, do not perform silent partial fallback
      return { placements: [], anchorBounds };
    }

    if (scopeMode === 'canvas_center') {
      const centerSym = options.canvasCenterSymmetry || 'mandala_d4';
      const globalTransforms = getAllowedTransformsForSymmetry(centerSym, totalR, totalC);

      for (const gGlobal of globalTransforms) {
        const isAnchorCopy = gGlobal === 'id';
        for (const ac of anchorCells) {
          const [tGR, tGC] = transformGridCoords(ac.gr, ac.gc, totalR, totalC, gGlobal);
          const finalTransform = composeD4(gGlobal, ac.transform);
          putPlacement(tGR, tGC, ac.baseTileId, finalTransform, isAnchorCopy, ac, gGlobal);
        }
      }
      return { placements: Array.from(cellMap.values()), anchorBounds };
    }

    if (scopeMode === 'block_sym') {
      const blockTransforms = getAllowedTransformsForSymmetry(mosaicData.blockSymmetryMode, N, N);
      const bRow = hitCell.row;
      const bCol = hitCell.col;

      for (const gBlock of blockTransforms) {
        const isId = gBlock === 'id';
        for (const ac of anchorCells) {
          const localR = ac.gr - bRow * N;
          const localC = ac.gc - bCol * N;
          const [tr, tc] = transformGridCoords(localR, localC, N, N, gBlock);
          const tGR = bRow * N + tr;
          const tGC = bCol * N + tc;
          const composed = composeD4(gBlock, ac.transform);
          putPlacement(tGR, tGC, ac.baseTileId, composed, isId, ac, gBlock);
        }
      }
      return { placements: Array.from(cellMap.values()), anchorBounds };
    }

    if (scopeMode === 'all_blocks') {
      const anchorBlock = mosaicData.grid[hitCell.row]?.[hitCell.col];
      const invAnchor = invertD4(anchorBlock?.transformFromSource || 'id');

      for (let br = 0; br < mosaicData.rows; br++) {
        for (let bc = 0; bc < mosaicData.cols; bc++) {
          const blk = mosaicData.grid[br][bc];
          const isAnchorBlk = br === hitCell.row && bc === hitCell.col;
          const relGrid = isAnchorBlk
            ? 'id'
            : composeD4(blk.transformFromSource || 'id', invAnchor);

          for (const ac of anchorCells) {
            const localR = ac.gr - hitCell.row * N;
            const localC = ac.gc - hitCell.col * N;
            const [tr, tc] = transformGridCoords(localR, localC, N, N, relGrid);
            const tGR = br * N + tr;
            const tGC = bc * N + tc;
            const composed = composeD4(relGrid, ac.transform);
            putPlacement(tGR, tGC, ac.baseTileId, composed, isAnchorBlk, ac, relGrid);
          }
        }
      }
      return { placements: Array.from(cellMap.values()), anchorBounds };
    }

    // Default: 'orbit_sym' (Caleidoscópio Hierárquico Bloco + Grade)
    const gridTransforms = getAllowedTransformsForSymmetry(mosaicData.gridSymmetryMode, totalR, totalC);
    const smallFitsQuadrant = H <= Math.max(1, Math.floor(N / 2)) && W <= Math.max(1, Math.floor(N / 2));
    const blockTransforms = smallFitsQuadrant
      ? getAllowedTransformsForSymmetry(mosaicData.blockSymmetryMode, N, N)
      : ['id'];

    const bRow = hitCell.row;
    const bCol = hitCell.col;

    for (const gGrid of gridTransforms) {
      for (const gBlock of blockTransforms) {
        const isAnchorCopy = gGrid === 'id' && gBlock === 'id';
        for (const ac of anchorCells) {
          let interGR = ac.gr;
          let interGC = ac.gc;
          let interTransform = ac.transform;

          if (gBlock !== 'id') {
            const localR = ac.gr - bRow * N;
            const localC = ac.gc - bCol * N;
            const [br, bc] = transformGridCoords(localR, localC, N, N, gBlock);
            interGR = bRow * N + br;
            interGC = bCol * N + bc;
            interTransform = composeD4(gBlock, interTransform);
          }

          const [tGR, tGC] = transformGridCoords(interGR, interGC, totalR, totalC, gGrid);
          const finalTransform = composeD4(gGrid, interTransform);
          putPlacement(tGR, tGC, ac.baseTileId, finalTransform, isAnchorCopy, ac, composeD4(gGrid, gBlock));
        }
      }
    }

    return { placements: Array.from(cellMap.values()), anchorBounds };
  }

  /**
   * Resolves all target subtile placements for the Rotate tool ('rotate') of any brush size
   * (1x1, 2x2, 3x3, 4x4, or full Supertile 'block') in either:
   * - rotateGroupMode === 'group' (rotates the K x K region as a rigid Supertile block)
   * - rotateGroupMode === 'individual' (rotates each subtile in place inside the K x K region)
   */
  function resolveRotateRegionPlacements(mosaicData, hitCell, options = {}) {
    if (!mosaicData || !hitCell) {
      return { placements: [], anchorBounds: null };
    }

    const N = mosaicData.subtilesPerSide;
    const totalR = mosaicData.rows * N;
    const totalC = mosaicData.cols * N;

    const isBlockSize = options.rotateSize === 'block';
    const K = isBlockSize ? N : Math.max(1, parseInt(options.rotateSize, 10) || 1);
    const snapToBlock = Boolean(options.snapToBlock || isBlockSize);
    const rotateGroupMode = options.rotateGroupMode || 'group'; // 'group' | 'individual'
    const rotateBehavior = ['mx','my'].includes(options.transformKey) ? 'd4_r90' : options.rotateBehavior || 'd4_r90'; // 'd4_r90' | 'family'
    const step = options.step < 0 ? -1 : 1;
    const scopeMode = options.scopeMode || 'canvas_center';
    const canvasCenterSymmetry = options.canvasCenterSymmetry || 'mandala_d4';

    let startGR;
    let startGC;
    if (snapToBlock) {
      startGR = hitCell.row * N;
      startGC = hitCell.col * N;
    } else {
      const anchorGR = hitCell.row * N + hitCell.subRow;
      const anchorGC = hitCell.col * N + hitCell.subCol;
      startGR = Math.max(0, Math.min(totalR - K, anchorGR - Math.floor((K - 1) / 2)));
      startGC = Math.max(0, Math.min(totalC - K, anchorGC - Math.floor((K - 1) / 2)));
    }

    const captured = captureSubtileRegion(
      mosaicData,
      startGR,
      startGC,
      startGR + K - 1,
      startGC + K - 1
    );
    if (!captured) return { placements: [], anchorBounds: null };

    const rotKey = ['mx','my'].includes(options.transformKey) ? options.transformKey : step < 0 ? 'r270' : 'r90';
    let rotatedPattern;

    if (K > 1 && rotateGroupMode === 'group') {
      // Rigid Supertile rotation: rotates the KxK coordinates AND each tile's orientation by +/-90°
      rotatedPattern = transformClonePattern(captured, rotKey);
    } else {
      // Individual subtile rotation in place
      const nextCells = Array.from({ length: captured.rows }, (_, r) =>
        Array.from({ length: captured.cols }, (__, c) => {
          const src = captured.cells[r][c];
          if (rotateBehavior === 'family') {
            const nextBase = getNextTileInFamily(src.baseTileId, step);
            const nextTr = src.transform || 'id';
            return {
              baseTileId: nextBase,
              tileId: getTransformedTileId(nextBase, nextTr),
              transform: nextTr
            };
          }
          const nextTr = composeD4(rotKey, src.transform || 'id');
          return {
            baseTileId: src.baseTileId,
            tileId: getTransformedTileId(src.baseTileId, nextTr),
            transform: nextTr
          };
        })
      );
      rotatedPattern = {
        ...captured,
        cells: nextCells
      };
    }

    const rigid = K > 1 && rotateGroupMode === 'group';
    for (let r = 0; r < rotatedPattern.rows; r++) {
      for (let c = 0; c < rotatedPattern.cols; c++) {
        const cell = rotatedPattern.cells[r][c];
        if (!cell) continue;
        const [sourceR, sourceC] = rigid
          ? transformGridCoords(r, c, rotatedPattern.rows, rotatedPattern.cols, invertD4(rotKey)) : [r, c];
        cell.sourceGR = captured.minGlobalRow + sourceR;
        cell.sourceGC = captured.minGlobalCol + sourceC;
      }
    }

    const resolved = resolveStampRegionPlacements(
      mosaicData,
      rotatedPattern,
      hitCell,
      scopeMode,
      'id',
      {
        snapToBlock,
        canvasCenterSymmetry,
        explicitStartGR: startGR,
        explicitStartGC: startGC,
        rotateExisting: {rotation: rotKey, step, familyOnly: !rigid && rotateBehavior === 'family'}
      }
    );

    // Overlapping scope copies can disagree about source cells. Keep complete
    // permutation cycles only: partial copies must never duplicate or erase edits.
    const byDestination = new Map(resolved.placements.map(cell => [`${cell.gr},${cell.gc}`, cell]));
    const visited = new Set();
    const cyclic = new Set();
    for (const start of byDestination.keys()) {
      const path = [], local = new Map();
      let key = start;
      while (byDestination.has(key) && !visited.has(key)) {
        if (local.has(key)) {
          for (const cycleKey of path.slice(local.get(key))) cyclic.add(cycleKey);
          break;
        }
        local.set(key, path.length);
        path.push(key);
        const cell = byDestination.get(key);
        key = `${cell.sourceGR},${cell.sourceGC}`;
      }
      path.forEach(cellKey => visited.add(cellKey));
    }
    resolved.placements = resolved.placements.filter(cell => cyclic.has(`${cell.gr},${cell.gc}`));
    return resolved;
  }


  /**
   * Applies resolved clone/stamp placements to the mosaic.
   * Returns true if at least one cell changed.
   */
  function applyStampPlacements(mosaicData, placements) {
    if (!mosaicData || !Array.isArray(placements) || placements.length === 0) {
      return false;
    }

    let changed = false;
    for (const p of placements) {
      const dstCell = mosaicData.grid[p.row]?.[p.col]?.cells[p.subRow]?.[p.subCol];
      if (!dstCell) continue;
      if (
        dstCell.baseTileId !== p.baseTileId ||
        dstCell.transform !== p.transform ||
        dstCell.tileId !== p.tileId
      ) {
        dstCell.baseTileId = p.baseTileId;
        dstCell.transform = p.transform;
        dstCell.tileId = p.tileId;
        changed = true;
      }
    }
    return changed;
  }

  /**
   * Creates a lightweight deep snapshot of all cells in mosaicData for Undo/Redo.
   */
  function cloneMosaicCellsSnapshot(mosaicData, frozenCells) {
    if (!mosaicData) return null;
    const { rows, cols, subtilesPerSide: N } = mosaicData;
    const gridSnap = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (__, c) =>
        Array.from({ length: N }, (___, sr) =>
          Array.from({ length: N }, (____, sc) => {
            const cell = mosaicData.grid[r][c].cells[sr][sc];
            return {
              baseTileId: cell.baseTileId,
              tileId: cell.tileId,
              transform: cell.transform
            };
          })
        )
      )
    );
    let frozenSnap = null;
    if (frozenCells instanceof Map) {
      frozenSnap = Array.from(frozenCells.entries());
    } else if (Array.isArray(frozenCells)) {
      frozenSnap = frozenCells.slice();
    }
    return {
      rows,
      cols,
      subtilesPerSide: N,
      gridSnap,
      frozenCells: frozenSnap
    };
  }

  /**
   * Restores a snapshot into mosaicData in-place.
   */
  function restoreMosaicCellsSnapshot(mosaicData, snapshot, outFrozenMap) {
    if (!mosaicData || !snapshot) return false;
    if (
      mosaicData.rows !== snapshot.rows ||
      mosaicData.cols !== snapshot.cols ||
      mosaicData.subtilesPerSide !== snapshot.subtilesPerSide
    ) {
      return false;
    }

    const { rows, cols, subtilesPerSide: N } = mosaicData;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        for (let sr = 0; sr < N; sr++) {
          for (let sc = 0; sc < N; sc++) {
            const dst = mosaicData.grid[r][c].cells[sr][sc];
            const src = snapshot.gridSnap[r][c][sr][sc];
            dst.baseTileId = src.baseTileId;
            dst.tileId = src.tileId;
            dst.transform = src.transform;
          }
        }
      }
    }

    if (snapshot.frozenCells && outFrozenMap instanceof Map) {
      outFrozenMap.clear();
      for (const [k, v] of snapshot.frozenCells) {
        outFrozenMap.set(k, { ...v });
      }
    }
    return true;
  }

  /**
   * Helper to draw corner brackets around a subtile bounding box [minGR..maxGR, minGC..maxGC].
   */
  function drawSubtileRegionBrackets(p, margin, subW, subH, minGR, minGC, maxGR, maxGC, strokeCol) {
    const sx = margin + minGC * subW;
    const sy = margin + minGR * subH;
    const rw = (maxGC - minGC + 1) * subW;
    const rh = (maxGR - minGR + 1) * subH;
    const bLen = Math.min(rw, rh, Math.max(subW, subH) * 1.2) * 0.28;

    p.noFill();
    p.stroke(strokeCol);
    p.strokeWeight(2.2);
    // TL
    p.line(sx + 2, sy + 2 + bLen, sx + 2, sy + 2);
    p.line(sx + 2, sy + 2, sx + 2 + bLen, sy + 2);
    // TR
    p.line(sx + rw - 2 - bLen, sy + 2, sx + rw - 2, sy + 2);
    p.line(sx + rw - 2, sy + 2, sx + rw - 2, sy + 2 + bLen);
    // BL
    p.line(sx + 2, sy + rh - 2 - bLen, sx + 2, sy + rh - 2);
    p.line(sx + 2, sy + rh - 2, sx + 2 + bLen, sy + rh - 2);
    // BR
    p.line(sx + rw - 2 - bLen, sy + rh - 2, sx + rw - 2, sy + rh - 2);
    p.line(sx + rw - 2, sy + rh - 2 - bLen, sx + rw - 2, sy + rh - 2);
  }

  // Trace only the perimeter of affected cells, including disconnected scope copies.
  // Shared edges stay invisible so the cursor does not become an automatic grid.
  function drawPlacementFootprint(p, placements, margin, subW, subH, strokeColor) {
    const cells = new Map(placements.map(cell => [`${cell.gr},${cell.gc}`, cell]));
    p.noFill();
    p.stroke(strokeColor);
    p.strokeWeight(1.8);
    for (const { gr, gc } of cells.values()) {
      const x = margin + gc * subW;
      const y = margin + gr * subH;
      if (!cells.has(`${gr - 1},${gc}`)) p.line(x, y, x + subW, y);
      if (!cells.has(`${gr + 1},${gc}`)) p.line(x, y + subH, x + subW, y + subH);
      if (!cells.has(`${gr},${gc - 1}`)) p.line(x, y, x, y + subH);
      if (!cells.has(`${gr},${gc + 1}`)) p.line(x + subW, y, x + subW, y + subH);
    }
  }

  /**
   * Renders the interactive Edit Scope highlights and Ghost Preview onto the p5 canvas.
   */
  function renderEditScopeAndGhostOverlay(p, mosaicData, layoutConfig, editPreview) {
    if (!mosaicData || !editPreview) return;

    const canvasW = layoutConfig.width;
    const canvasH = layoutConfig.height;
    const margin = Math.max(0, Number(layoutConfig.margin) || 0);
    const paddingRatio = Math.max(0, Math.min(0.35, Number(layoutConfig.paddingRatio ?? 0.05)));
    const drawW = canvasW - margin * 2;
    const drawH = canvasH - margin * 2;
    if (drawW <= 0 || drawH <= 0) return;

    const blockW = drawW / mosaicData.cols;
    const blockH = drawH / mosaicData.rows;
    const N = mosaicData.subtilesPerSide;
    const subW = blockW / N;
    const subH = blockH / N;
    const subPadding = Math.min(subW, subH) * paddingRatio;
    const bgColor = layoutConfig.bgColor || '#0c0c0e';
    const fgColor = layoutConfig.fgColor || '#e2e0dc';

    p.push();

    // Canvas-wide grids and axes are drawn only by renderGuidesAndOverlays,
    // according to the user's guide toggles. The edit preview adds action feedback.

    if (editPreview.selectedCells?.length) {
      drawPlacementFootprint(p,editPreview.selectedCells,margin,subW,subH,p.color(90,160,255,230));
      if (!editPreview.regionPlacements?.length && !editPreview.dragSelectionRect) { p.pop(); return; }
    }

    // 1. Highlight captured source region with emerald corner brackets if present
    if (editPreview.stampBlock && Number.isInteger(editPreview.stampBlock.minGlobalRow)) {
      drawSubtileRegionBrackets(
        p,
        margin,
        subW,
        subH,
        editPreview.stampBlock.minGlobalRow,
        editPreview.stampBlock.minGlobalCol,
        editPreview.stampBlock.maxGlobalRow,
        editPreview.stampBlock.maxGlobalCol,
        p.color(52, 211, 153, 200)
      );
    }

    // 2. If user is actively Click-and-Dragging to select a Clone / Supertile Region
    if (editPreview.dragSelectionRect) {
      const { minGR, minGC, maxGR, maxGC } = editPreview.dragSelectionRect;
      const sx = margin + minGC * subW;
      const sy = margin + minGR * subH;
      const rw = (maxGC - minGC + 1) * subW;
      const rh = (maxGR - minGR + 1) * subH;

      p.fill(52, 211, 153, 42);
      p.stroke(52, 211, 153, 245);
      p.strokeWeight(2);
      if (editPreview.selectionShape === 'brush') {
        p.noStroke();
        for (const cell of editPreview.selectionCells || []) p.rect(margin+cell.gc*subW, margin+cell.gr*subH, subW, subH);
        p.stroke(52, 211, 153, 245);
        drawPlacementFootprint(p, editPreview.selectionCells || [], margin, subW, subH, p.color(52,211,153,245));
      } else {
        p.rect(sx, sy, rw, rh, 3);
      }

      // Dimensions badge
      const selCols = maxGC - minGC + 1;
      const selRows = maxGR - minGR + 1;
      const label = `${selCols} × ${selRows}`;
      p.noStroke();
      p.fill(16, 24, 22, 235);
      p.rectMode(p.CENTER);
      p.rect(sx + rw / 2, Math.max(margin + 14, sy - 14), 144, 22, 5);
      p.fill(52, 211, 153, 255);
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(11);
      p.textStyle(p.BOLD);
      p.text(label, sx + rw / 2, Math.max(margin + 14, sy - 14));
      p.rectMode(p.CORNER);

      p.pop();
      return;
    }

    // 3. If in 'select' mode (waiting for user to click & drag a region), highlight hovered subtile or block
    if (editPreview.stampInteractionMode === 'select') {
      if (editPreview.hoveredCell) {
        if (editPreview.snapToBlock) {
          const minGR = editPreview.hoveredCell.row * N;
          const minGC = editPreview.hoveredCell.col * N;
          const sx = margin + minGC * subW;
          const sy = margin + minGR * subH;
          p.fill(52, 211, 153, 35);
          p.stroke(52, 211, 153, 245);
          p.strokeWeight(2.2);
          p.rect(sx + 1, sy + 1, blockW - 2, blockH - 2, 4);
        } else {
          const gr = editPreview.hoveredCell.row * N + editPreview.hoveredCell.subRow;
          const gc = editPreview.hoveredCell.col * N + editPreview.hoveredCell.subCol;
          const sx = margin + gc * subW;
          const sy = margin + gr * subH;
          p.fill(52, 211, 153, 35);
          p.stroke(52, 211, 153, 245);
          p.strokeWeight(2.2);
          p.rect(sx + 1, sy + 1, subW - 2, subH - 2, 3);
        }
      }
      p.pop();
      return;
    }

    // 4. Unified Region Placements Ghost Preview (Paint Supertile / Rotate Region / Clone Stamp)
    const placements = editPreview.regionPlacements || editPreview.stampPlacements || [];
    if (placements.length > 0) {
      const bgCol = p.color(bgColor);
      bgCol.setAlpha(185);
      const ghostFg = p.color(fgColor);
      ghostFg.setAlpha(220);

      const isRotateTool = editPreview.tool === 'rotate';

      if (isRotateTool) {
        p.noStroke();
        p.fill(0, 210, 255, 24);
        for (const cell of placements) {
          p.rect(margin + cell.gc * subW, margin + cell.gr * subH, subW, subH);
        }
        drawPlacementFootprint(p, placements, margin, subW, subH, p.color(0, 210, 255, 210));
        drawPlacementFootprint(p, placements.filter(cell => cell.isAnchor), margin, subW, subH,
          p.color(255, 180, 50, 245));
        p.pop();
        return;
      }

      for (const pl of placements) {
        const sx = margin + pl.gc * subW;
        const sy = margin + pl.gr * subH;

        if (!isRotateTool) {
          p.noStroke();
          p.fill(bgCol);
          p.rect(sx, sy, subW, subH);

          const renderer = TILE_RENDERERS[pl.baseTileId] || TILE_RENDERERS[pl.tileId];
          if (renderer) {
            const meta = D4_METADATA[pl.transform] || D4_METADATA.id;
            const dw = meta.swapsAxes ? subH : subW;
            const dh = meta.swapsAxes ? subW : subH;

            p.push();
            p.translate(sx + subW / 2, sy + subH / 2);
            applyD4ToContext(p, pl.transform);
            renderer(p, dw, dh, subPadding, ghostFg);
            p.pop();
          }
        }

        // Mark the cursor cell, without outlining every symmetry replica.
        const multiCellAnchor = editPreview.anchorBounds &&
          (editPreview.anchorBounds.rows > 1 || editPreview.anchorBounds.cols > 1);
        if (pl.isAnchor && !multiCellAnchor) {
          p.noFill();
          p.stroke(p.color(255, 180, 50, 235));
          p.strokeWeight(1.8);
          p.rect(sx + 1, sy + 1, subW - 2, subH - 2, 2);
        }
      }

      if (editPreview.anchorBounds && (editPreview.anchorBounds.rows > 1 || editPreview.anchorBounds.cols > 1)) {
        const ab = editPreview.anchorBounds;
        drawSubtileRegionBrackets(
          p,
          margin,
          subW,
          subH,
          Math.max(0, ab.minGR),
          Math.max(0, ab.minGC),
          Math.min(mosaicData.rows * N - 1, ab.maxGR),
          Math.min(mosaicData.cols * N - 1, ab.maxGC),
          p.color(255, 180, 50, 255)
        );
      }

      p.pop();
      return;
    }

    // 5. Fallback: Single Subtile Scope Overlay + Ghost Preview
    const targets = editPreview.subtileTargets || [];
    if (targets.length === 0) {
      p.pop();
      return;
    }

    const showGhostTile = Number.isInteger(editPreview.previewBaseTileId);
    const previewAnchorTransform = editPreview.previewAnchorTransform || 'id';

    for (const t of targets) {
      const sx = margin + t.col * blockW + t.subCol * subW;
      const sy = margin + t.row * blockH + t.subRow * subH;

      if (showGhostTile && !editPreview.isEyedropper) {
        const bgCol = p.color(bgColor);
        bgCol.setAlpha(185);
        p.noStroke();
        p.fill(bgCol);
        p.rect(sx, sy, subW, subH);

        const renderer = TILE_RENDERERS[editPreview.previewBaseTileId];
        if (renderer) {
          const composed = composeD4(t.relTransform, previewAnchorTransform);
          const meta = D4_METADATA[composed] || D4_METADATA.id;
          const dw = meta.swapsAxes ? subH : subW;
          const dh = meta.swapsAxes ? subW : subH;
          const ghostFg = p.color(fgColor);
          ghostFg.setAlpha(220);

          p.push();
          p.translate(sx + subW / 2, sy + subH / 2);
          applyD4ToContext(p, composed);
          renderer(p, dw, dh, subPadding, ghostFg);
          p.pop();
        }
      }

      p.noFill();
      if (editPreview.isEyedropper) {
        if (t.isAnchor) {
          p.stroke(52, 211, 153, 255);
          p.strokeWeight(2.4);
          p.rect(sx + 1, sy + 1, subW - 2, subH - 2, 2);
        }
      } else if (t.isAnchor) {
        p.stroke(255, 180, 50, 255);
        p.strokeWeight(2.2);
        p.rect(sx + 1, sy + 1, subW - 2, subH - 2, 2);
      }
    }

    p.pop();
  }

  /**
   * Checks whether the current mosaic data strictly satisfies D4/C4/D2 mathematical invariance.
   * Verifies that for every transformation g in the symmetry group, every cell matches g(srcCell).
   */
  function isMosaicD4Invariant(mosaicData) {
    if (!mosaicData || !mosaicData.grid || !mosaicData.grid.length) return true;
    const N = mosaicData.subtilesPerSide || (mosaicData.grid[0][0].cells ? mosaicData.grid[0][0].cells.length : 1);
    const rows = mosaicData.rows || mosaicData.grid.length;
    const cols = mosaicData.cols || mosaicData.grid[0].length;
    const R = rows * N;
    const C = cols * N;

    const mode = mosaicData.gridSymmetryMode || 'none';
    if (mode === 'none' || mode === 'kaleidoscope') {
      return true;
    }

    const D4 = (typeof window !== 'undefined' && window.D4Symmetry) || null;
    const Registry = (typeof window !== 'undefined' && window.TileRegistry) || null;
    if (!D4 || !Registry) return true;

    const { getAllowedTransformsForSymmetry, transformGridCoords } = D4;
    const { getTransformedTileId } = Registry;

    const transforms = getAllowedTransformsForSymmetry(mode, R, C);
    if (!transforms || !transforms.length) return true;

    const cellAt = (r, c) => {
      const br = Math.floor(r / N);
      const bc = Math.floor(c / N);
      return mosaicData.grid[br]?.[bc]?.cells?.[r % N]?.[c % N] || null;
    };

    for (const g of transforms) {
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          const [tr, tc] = transformGridCoords(r, c, R, C, g);
          const src = cellAt(r, c);
          const dst = cellAt(tr, tc);
          if (!src || !dst) return false;
          if (dst.tileId !== getTransformedTileId(src.tileId, g)) {
            return false;
          }
        }
      }
    }

    const blockMode = mosaicData.blockSymmetryMode;
    if (blockMode && blockMode !== 'none' && blockMode !== 'kaleidoscope') {
      const blockTransforms = getAllowedTransformsForSymmetry(blockMode, N, N);
      for (let br = 0; br < rows; br++) {
        for (let bc = 0; bc < cols; bc++) {
          const block = mosaicData.grid[br]?.[bc];
          if (!block || !block.cells) continue;
          for (const g of blockTransforms) {
            for (let sr = 0; sr < N; sr++) {
              for (let sc = 0; sc < N; sc++) {
                const [tsr, tsc] = transformGridCoords(sr, sc, N, N, g);
                const src = block.cells[sr]?.[sc];
                const dst = block.cells[tsr]?.[tsc];
                if (!src || !dst) return false;
                if (dst.tileId !== getTransformedTileId(src.tileId, g)) {
                  return false;
                }
              }
            }
          }
        }
      }
    }

    return true;
  }

  window.MosaicEngine = {
    EDIT_SCOPES,
    generateMosaic,
    generateMosaicWithFrozen,
    generateEdgeMatchedMosaic,
    generateCircuitsMosaic,
    computeMosaicEdgeStats,
    applyFrozenCells,
    isMosaicD4Invariant,
    transformBlock,
    renderMosaicToContext,
    renderGuidesAndOverlays,
    createSupertilePattern,
    resizeSupertilePattern,
    symmetrizeSupertilePattern,
    captureSubtileRegion,
    mergeRegionSelections,
    createRegionGesture,
    extendRegionGesture,
    getRegionGestureCells,
    captureBlockPattern,
    transformClonePattern,
    resolveStampRegionPlacements,
    resolveRotateRegionPlacements,
    applyStampPlacements,
    cloneMosaicCellsSnapshot,
    snapshotMosaicCells: cloneMosaicCellsSnapshot,
    restoreMosaicCellsSnapshot,
    renderEditScopeAndGhostOverlay
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = window.MosaicEngine;
  }
})();

