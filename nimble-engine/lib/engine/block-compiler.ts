interface CompiledBlock {
  id: string;
  type: string;
  label: string;
  config: Record<string, unknown>;
}

interface CompiledEdge {
  source: string;
  target: string;
  sourceHandle: string;
  targetHandle: string;
}

export function compileBlockGraph(): string {
  if (typeof window === 'undefined') return '';

  try {
    const flowContainer = document.querySelector('.react-flow');
    if (!flowContainer) return '';

    const nodesData = extractNodesFromDOM();
    const edgesData = extractEdgesFromDOM();

    if (nodesData.length === 0) return '';

    return generateCode(nodesData, edgesData);
  } catch {
    return '';
  }
}

function extractNodesFromDOM(): CompiledBlock[] {
  const nodes: CompiledBlock[] = [];
  const nodeElements = document.querySelectorAll('.react-flow__node');

  nodeElements.forEach(el => {
    const id = el.getAttribute('data-id') || '';
    const headerEl = el.querySelector('[class*="rounded-t-lg"]') as HTMLElement;
    const label = headerEl?.textContent || '';
    let blockType = 'action';

    const bgEl = el.querySelector('.rounded-lg.border') as HTMLElement;
    if (bgEl) {
      const borderColor = bgEl.style.borderColor;
      if (borderColor.includes('124, 58, 237') || borderColor.includes('#7c3aed')) blockType = 'event';
      else if (borderColor.includes('59, 130, 246') || borderColor.includes('#3b82f6')) blockType = 'action';
      else if (borderColor.includes('34, 197, 94') || borderColor.includes('#22c55e')) blockType = 'condition';
      else if (borderColor.includes('245, 158, 11') || borderColor.includes('#f59e0b')) blockType = 'variable';
      else if (borderColor.includes('239, 68, 68') || borderColor.includes('#ef4444')) blockType = 'math';
    }

    nodes.push({ id, type: blockType, label, config: {} });
  });

  return nodes;
}

function extractEdgesFromDOM(): CompiledEdge[] {
  const edges: CompiledEdge[] = [];
  const edgeElements = document.querySelectorAll('.react-flow__edge');

  edgeElements.forEach(el => {
    const source = el.getAttribute('data-source') || '';
    const target = el.getAttribute('data-target') || '';
    const sourceHandle = el.getAttribute('data-sourcehandle') || 'output-0';
    const targetHandle = el.getAttribute('data-targethandle') || 'input-0';
    if (source && target) {
      edges.push({ source, target, sourceHandle, targetHandle });
    }
  });

  return edges;
}

function generateCode(nodes: CompiledBlock[], edges: CompiledEdge[]): string {
  const lines: string[] = [];
  const eventNodes = nodes.filter(n => n.type === 'event');
  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  const getOutgoingNodes = (nodeId: string): CompiledBlock[] => {
    return edges
      .filter(e => e.source === nodeId)
      .map(e => nodeMap.get(e.target))
      .filter(Boolean) as CompiledBlock[];
  };

  const compileAction = (node: CompiledBlock, depth: number): string => {
    const indent = '  '.repeat(depth);
    switch (node.label) {
      case 'Hareket Ettir':
        return `${indent}Nimble.move(this, 200 * dt, 0);`;
      case 'Döndür':
        return `${indent}Nimble.setRotation(this, Nimble.getPosition(this).rotation + 90 * dt);`;
      case 'Ölçekle':
        return `${indent}Nimble.setScale(this, 2, 2);`;
      case 'Sil':
        return `${indent}Nimble.destroy(this);`;
      case 'Sahne Değiştir':
        return `${indent}// Sahne değiştirme yakında`;
      default:
        return `${indent}// ${node.label}`;
    }
  };

  const compileCondition = (node: CompiledBlock, depth: number, body: string): string => {
    const indent = '  '.repeat(depth);
    switch (node.label) {
      case 'Eşit mi?':
        return `${indent}if (a === b) {\n${body}\n${indent}}`;
      case 'Büyük mü?':
        return `${indent}if (a > b) {\n${body}\n${indent}}`;
      case 'Aktif mi?':
        return `${indent}if (this && this.active) {\n${body}\n${indent}}`;
      default:
        return `${indent}// ${node.label}\n${body}`;
    }
  };

  const compileChain = (nodeId: string, depth: number): string[] => {
    const node = nodeMap.get(nodeId);
    if (!node) return [];
    const result: string[] = [];
    const outgoing = getOutgoingNodes(nodeId);

    if (node.type === 'action') {
      result.push(compileAction(node, depth));
    } else if (node.type === 'condition' && outgoing.length > 0) {
      const bodyLines = outgoing.flatMap(child => compileChain(child.id, depth + 1));
      result.push(compileCondition(node, depth, bodyLines.join('\n')));
    } else if (node.type === 'math') {
      if (node.label === 'Toplama') result.push(`${'  '.repeat(depth)}// a + b`);
      else if (node.label === 'Çıkarma') result.push(`${'  '.repeat(depth)}// a - b`);
      else if (node.label === 'Çarpma') result.push(`${'  '.repeat(depth)}// a * b`);
    }

    for (const child of outgoing) {
      if (child.type !== 'condition') {
        result.push(...compileChain(child.id, depth));
      }
    }

    return result;
  };

  for (const eventNode of eventNodes) {
    const outgoing = getOutgoingNodes(eventNode.id);
    const bodyLines = outgoing.flatMap(child => compileChain(child.id, 1));
    const body = bodyLines.join('\n');

    switch (eventNode.label) {
      case 'Oyun Başladığında':
        lines.push(`// --- Blok: ${eventNode.label} ---`);
        lines.push(`if (typeof OnStart === 'function') {`);
        lines.push(`  OnStart(() => {`);
        lines.push(body || '    // Aksiyon ekleyin');
        lines.push(`  });`);
        lines.push(`}`);
        break;
      case 'Her Karedе':
        lines.push(`// --- Blok: ${eventNode.label} ---`);
        lines.push(`if (typeof OnUpdate === 'function') {`);
        lines.push(`  OnUpdate((dt) => {`);
        lines.push(body || '    // Aksiyon ekleyin');
        lines.push(`  });`);
        lines.push(`}`);
        break;
      case 'Tıklama':
        lines.push(`// --- Blok: ${eventNode.label} ---`);
        lines.push(`if (typeof OnClick === 'function') {`);
        lines.push(`  OnClick(() => {`);
        lines.push(body || '    // Aksiyon ekleyin');
        lines.push(`  });`);
        lines.push(`}`);
        break;
      case 'Tuş Basıldı':
        lines.push(`// --- Blok: ${eventNode.label} ---`);
        lines.push(`if (typeof OnKeyDown === 'function') {`);
        lines.push(`  OnKeyDown((key) => {`);
        lines.push(body || '    // Aksiyon ekleyin');
        lines.push(`  });`);
        lines.push(`}`);
        break;
      default:
        lines.push(`// --- Blok: ${eventNode.label} ---`);
        lines.push(body || '// Tanımsız olay');
    }
    lines.push('');
  }

  return lines.join('\n');
}
