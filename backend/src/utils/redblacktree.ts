export enum Color {
  RED = 'RED',
  BLACK = 'BLACK'
}

export class RBNode<K, V> {
  key: K;
  value: V;
  color: Color;
  left: RBNode<K, V> | null;
  right: RBNode<K, V> | null;
  parent: RBNode<K, V> | null;

  constructor(key: K, value: V, color: Color = Color.RED) {
    this.key = key;
    this.value = value;
    this.color = color;
    this.left = null;
    this.right = null;
    this.parent = null;
  }
}

export class RedBlackTree<K, V> {
  private root: RBNode<K, V> | null = null;
  private size: number = 0;
  private compareFn: (a: K, b: K) => number;

  constructor(compareFn?: (a: K, b: K) => number) {
    this.compareFn = compareFn || this.defaultCompare;
  }

  private defaultCompare(a: K, b: K): number {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
  }

  insert(key: K, value: V): void {
    const newNode = new RBNode(key, value);
    
    if (!this.root) {
      this.root = newNode;
      this.root.color = Color.BLACK;
      this.size++;
      return;
    }

    this.insertNode(this.root, newNode);
    this.fixInsert(newNode);
    this.size++;
  }

  private insertNode(root: RBNode<K, V>, node: RBNode<K, V>): void {
    const cmp = this.compareFn(node.key, root.key);
    
    if (cmp < 0) {
      if (root.left === null) {
        root.left = node;
        node.parent = root;
      } else {
        this.insertNode(root.left, node);
      }
    } else if (cmp > 0) {
      if (root.right === null) {
        root.right = node;
        node.parent = root;
      } else {
        this.insertNode(root.right, node);
      }
    } else {
      root.value = node.value;
      this.size--;
    }
  }

  private fixInsert(node: RBNode<K, V>): void {
    while (node !== this.root && node.parent!.color === Color.RED) {
      const parent = node.parent!;
      const grandparent = parent.parent!;

      if (parent === grandparent.left) {
        const uncle = grandparent.right;
        
        if (uncle && uncle.color === Color.RED) {
          parent.color = Color.BLACK;
          uncle.color = Color.BLACK;
          grandparent.color = Color.RED;
          node = grandparent;
        } else {
          if (node === parent.right) {
            node = parent;
            this.rotateLeft(node);
          }
          node.parent!.color = Color.BLACK;
          node.parent!.parent!.color = Color.RED;
          this.rotateRight(node.parent!.parent!);
        }
      } else {
        const uncle = grandparent.left;
        
        if (uncle && uncle.color === Color.RED) {
          parent.color = Color.BLACK;
          uncle.color = Color.BLACK;
          grandparent.color = Color.RED;
          node = grandparent;
        } else {
          if (node === parent.left) {
            node = parent;
            this.rotateRight(node);
          }
          node.parent!.color = Color.BLACK;
          node.parent!.parent!.color = Color.RED;
          this.rotateLeft(node.parent!.parent!);
        }
      }
    }
    
    this.root!.color = Color.BLACK;
  }

  private rotateLeft(node: RBNode<K, V>): void {
    const rightChild = node.right!;
    node.right = rightChild.left;
    
    if (rightChild.left) {
      rightChild.left.parent = node;
    }
    
    rightChild.parent = node.parent;
    
    if (!node.parent) {
      this.root = rightChild;
    } else if (node === node.parent.left) {
      node.parent.left = rightChild;
    } else {
      node.parent.right = rightChild;
    }
    
    rightChild.left = node;
    node.parent = rightChild;
  }

  private rotateRight(node: RBNode<K, V>): void {
    const leftChild = node.left!;
    node.left = leftChild.right;
    
    if (leftChild.right) {
      leftChild.right.parent = node;
    }
    
    leftChild.parent = node.parent;
    
    if (!node.parent) {
      this.root = leftChild;
    } else if (node === node.parent.right) {
      node.parent.right = leftChild;
    } else {
      node.parent.left = leftChild;
    }
    
    leftChild.right = node;
    node.parent = leftChild;
  }

  get(key: K): V | undefined {
    const node = this.findNode(this.root, key);
    return node ? node.value : undefined;
  }

  private findNode(node: RBNode<K, V> | null, key: K): RBNode<K, V> | null {
    if (!node) return null;
    
    const cmp = this.compareFn(key, node.key);
    
    if (cmp < 0) return this.findNode(node.left, key);
    if (cmp > 0) return this.findNode(node.right, key);
    return node;
  }

  delete(key: K): boolean {
    const node = this.findNode(this.root, key);
    if (!node) return false;
    
    this.deleteNode(node);
    this.size--;
    return true;
  }

  private deleteNode(node: RBNode<K, V>): void {
    let replacement: RBNode<K, V> | null;
    let replacementParent: RBNode<K, V> | null;
    
    if (!node.left || !node.right) {
      replacement = node.left || node.right;
      replacementParent = node.parent;
      
      if (!node.parent) {
        this.root = replacement;
      } else if (node === node.parent.left) {
        node.parent.left = replacement;
      } else {
        node.parent.right = replacement;
      }
      
      if (replacement) {
        replacement.parent = node.parent;
      }
      
      if (node.color === Color.BLACK) {
        if (replacement && replacement.color === Color.RED) {
          replacement.color = Color.BLACK;
        } else if (replacementParent) {
          this.fixDelete(replacement, replacementParent);
        }
      }
    } else {
      const successor = this.findMin(node.right);
      node.key = successor.key;
      node.value = successor.value;
      this.deleteNode(successor);
    }
  }

  private fixDelete(node: RBNode<K, V> | null, parent: RBNode<K, V>): void {
    while (node !== this.root && (!node || node.color === Color.BLACK)) {
      if (node === parent.left) {
        let sibling = parent.right;
        
        if (sibling && sibling.color === Color.RED) {
          sibling.color = Color.BLACK;
          parent.color = Color.RED;
          this.rotateLeft(parent);
          sibling = parent.right;
        }
        
        if (sibling && 
            (!sibling.left || sibling.left.color === Color.BLACK) &&
            (!sibling.right || sibling.right.color === Color.BLACK)) {
          sibling.color = Color.RED;
          node = parent;
          parent = node.parent!;
        } else if (sibling) {
          if (!sibling.right || sibling.right.color === Color.BLACK) {
            if (sibling.left) sibling.left.color = Color.BLACK;
            sibling.color = Color.RED;
            this.rotateRight(sibling);
            sibling = parent.right;
          }
          
          if (sibling) {
            sibling.color = parent.color;
            parent.color = Color.BLACK;
            if (sibling.right) sibling.right.color = Color.BLACK;
            this.rotateLeft(parent);
          }
          node = this.root;
        }
      } else {
        let sibling = parent.left;
        
        if (sibling && sibling.color === Color.RED) {
          sibling.color = Color.BLACK;
          parent.color = Color.RED;
          this.rotateRight(parent);
          sibling = parent.left;
        }
        
        if (sibling &&
            (!sibling.left || sibling.left.color === Color.BLACK) &&
            (!sibling.right || sibling.right.color === Color.BLACK)) {
          sibling.color = Color.RED;
          node = parent;
          parent = node.parent!;
        } else if (sibling) {
          if (!sibling.left || sibling.left.color === Color.BLACK) {
            if (sibling.right) sibling.right.color = Color.BLACK;
            sibling.color = Color.RED;
            this.rotateLeft(sibling);
            sibling = parent.left;
          }
          
          if (sibling) {
            sibling.color = parent.color;
            parent.color = Color.BLACK;
            if (sibling.left) sibling.left.color = Color.BLACK;
            this.rotateRight(parent);
          }
          node = this.root;
        }
      }
    }
    
    if (node) node.color = Color.BLACK;
  }

  private findMin(node: RBNode<K, V>): RBNode<K, V> {
    while (node.left) {
      node = node.left;
    }
    return node;
  }

  has(key: K): boolean {
    return this.findNode(this.root, key) !== null;
  }

  getSize(): number {
    return this.size;
  }

  clear(): void {
    this.root = null;
    this.size = 0;
  }

  toArray(): Array<[K, V]> {
    const result: Array<[K, V]> = [];
    this.inorderTraversal(this.root, result);
    return result;
  }

  private inorderTraversal(node: RBNode<K, V> | null, result: Array<[K, V]>): void {
    if (!node) return;
    
    this.inorderTraversal(node.left, result);
    result.push([node.key, node.value]);
    this.inorderTraversal(node.right, result);
  }

  forEach(callback: (key: K, value: V) => void): void {
    this.inorderForEach(this.root, callback);
  }

  private inorderForEach(node: RBNode<K, V> | null, callback: (key: K, value: V) => void): void {
    if (!node) return;
    
    this.inorderForEach(node.left, callback);
    callback(node.key, node.value);
    this.inorderForEach(node.right, callback);
  }
}