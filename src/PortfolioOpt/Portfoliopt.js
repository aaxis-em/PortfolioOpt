import React, { useState, useRef, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  TrendingUp,
  DollarSign,
  Briefcase,
  Zap,
  Play,
  Upload,
  Download,
  Pause,
  SkipForward,
  Move,
  RotateCcw,
} from "lucide-react";

const PortfolioOptimizer = () => {
  const [assets, setAssets] = useState([
    { id: 1, name: "Apple", cost: 150, expectedReturn: 45 },
    { id: 2, name: "Tesla", cost: 200, expectedReturn: 70 },
    { id: 3, name: "Microsoft", cost: 300, expectedReturn: 85 },
    { id: 4, name: "Amazon", cost: 120, expectedReturn: 40 },
  ]);
  const [budget, setBudget] = useState(600);
  const [result, setResult] = useState(null);
  const [stats, setStats] = useState(null);
  const [treeNodes, setTreeNodes] = useState([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [animationSpeed, setAnimationSpeed] = useState(1000);
  const [isPanning, setIsPanning] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const svgRef = useRef(null);
  const fileInputRef = useRef(null);
  const animationRef = useRef(null);

  class Asset {
    constructor(id, name, cost, expectedReturn) {
      this.id = id;
      this.name = name;
      this.cost = cost;
      this.expectedReturn = expectedReturn;
      this.ratio = expectedReturn / cost;
    }
  }

  class TreeNode {
    constructor(
      level,
      profit,
      weight,
      bound,
      selected,
      included,
      x,
      y,
      parentId,
      id,
      status = "pending",
      nodeNumber = null,
    ) {
      this.level = level;
      this.profit = profit;
      this.weight = weight;
      this.bound = bound;
      this.selected = selected || [];
      this.included = included;
      this.x = x;
      this.y = y;
      this.parentId = parentId;
      this.id = id;
      this.status = status; // 'pending', 'exploring', 'pruned', 'optimal', 'feasible'
      this.nodeNumber = nodeNumber; // Display number for the node
      this.isOnOptimalPath = false; // Will be set to true for nodes on optimal path
    }
  }

  const calculateBound = (node, n, capacity, sortedAssets) => {
    if (node.weight >= capacity) return 0;

    let profitBound = node.profit;
    let j = node.level + 1;
    let totalWeight = node.weight;

    while (j < n && totalWeight + sortedAssets[j].cost <= capacity) {
      totalWeight += sortedAssets[j].cost;
      profitBound += sortedAssets[j].expectedReturn;
      j++;
    }

    if (j < n) {
      profitBound += (capacity - totalWeight) * sortedAssets[j].ratio;
    }

    return profitBound;
  };

  const branchAndBoundVisualized = (assetList, totalBudget) => {
    const n = assetList.length;
    const sortedAssets = assetList
      .map((a) => new Asset(a.id, a.name, a.cost, a.expectedReturn))
      .sort((a, b) => b.ratio - a.ratio);

    let maxProfit = 0;
    let bestSelection = [];
    let bestNodeId = null;
    let nodesExplored = 0;
    let nodesPruned = 0;
    let nodeIdCounter = 0;
    let displayNodeCounter = 1;
    const visualSteps = [];
    const allNodes = [];

    const queue = [];
    const rootNode = new TreeNode(
      -1,
      0,
      0,
      0,
      [],
      null,
      2000,
      80,
      null,
      nodeIdCounter++,
      "exploring",
      displayNodeCounter++,
    );
    rootNode.bound = calculateBound(rootNode, n, totalBudget, sortedAssets);
    queue.push(rootNode);
    allNodes.push(rootNode);

    // Only record key steps, not every single operation
    let stepCounter = 0;
    const recordStep = (nodes, currentNode, action, maxProfit, queue) => {
      stepCounter++;
      // Record every step for small trees, every 3rd step for larger trees
      if (n <= 5 || stepCounter % 3 === 0) {
        visualSteps.push({
          nodes: JSON.parse(JSON.stringify(nodes)),
          currentNode,
          action,
          maxProfit,
          queue: [...queue],
        });
      }
    };

    recordStep(allNodes, rootNode, "Initialize root node", maxProfit, queue);

    while (queue.length > 0) {
      queue.sort((a, b) => b.bound - a.bound);
      const current = queue.shift();
      nodesExplored++;

      current.status = "exploring";
      recordStep(
        allNodes,
        current,
        `Exploring node ${current.nodeNumber}`,
        maxProfit,
        queue,
      );

      if (current.bound <= maxProfit) {
        nodesPruned++;
        current.status = "pruned";
        recordStep(
          allNodes,
          current,
          `Node ${current.nodeNumber} pruned`,
          maxProfit,
          queue,
        );
        continue;
      }

      const level = current.level + 1;
      if (level >= n) continue;

      const baseX = current.x;
      const verticalSpacing = 120;
      const horizontalSpacing = Math.max(200, 1000 / Math.pow(2, level + 1));

      // Include node (left child)
      const includeNode = new TreeNode(
        level,
        current.profit + sortedAssets[level].expectedReturn,
        current.weight + sortedAssets[level].cost,
        0,
        [...current.selected, sortedAssets[level]],
        true,
        baseX - horizontalSpacing,
        80 + (level + 1) * verticalSpacing,
        current.id,
        nodeIdCounter++,
        "pending",
        displayNodeCounter++,
      );

      if (includeNode.weight <= totalBudget && includeNode.profit > maxProfit) {
        maxProfit = includeNode.profit;
        bestSelection = includeNode.selected;
        bestNodeId = includeNode.id;
        includeNode.status = "optimal";
      } else if (includeNode.weight <= totalBudget) {
        includeNode.status = "feasible";
      }

      includeNode.bound = calculateBound(
        includeNode,
        n,
        totalBudget,
        sortedAssets,
      );
      allNodes.push(includeNode);

      if (includeNode.bound > maxProfit) {
        queue.push(includeNode);
        recordStep(
          allNodes,
          includeNode,
          `Node ${includeNode.nodeNumber}: Include ${sortedAssets[level].name}`,
          maxProfit,
          queue,
        );
      } else {
        nodesPruned++;
        includeNode.status = "pruned";
        recordStep(
          allNodes,
          includeNode,
          `Node ${includeNode.nodeNumber} pruned`,
          maxProfit,
          queue,
        );
      }

      // Exclude node (right child)
      const excludeNode = new TreeNode(
        level,
        current.profit,
        current.weight,
        0,
        [...current.selected],
        false,
        baseX + horizontalSpacing,
        80 + (level + 1) * verticalSpacing,
        current.id,
        nodeIdCounter++,
        "pending",
        displayNodeCounter++,
      );

      excludeNode.bound = calculateBound(
        excludeNode,
        n,
        totalBudget,
        sortedAssets,
      );
      allNodes.push(excludeNode);

      if (excludeNode.bound > maxProfit) {
        queue.push(excludeNode);
        recordStep(
          allNodes,
          excludeNode,
          `Node ${excludeNode.nodeNumber}: Exclude ${sortedAssets[level].name}`,
          maxProfit,
          queue,
        );
      } else {
        nodesPruned++;
        excludeNode.status = "pruned";
        recordStep(
          allNodes,
          excludeNode,
          `Node ${excludeNode.nodeNumber} pruned`,
          maxProfit,
          queue,
        );
      }
    }

    // Mark optimal path
    if (bestNodeId !== null) {
      let currentId = bestNodeId;
      while (currentId !== null) {
        const node = allNodes.find((n) => n.id === currentId);
        if (node) {
          node.isOnOptimalPath = true;
          node.status = "optimal";
          currentId = node.parentId;
        } else {
          break;
        }
      }

      // Update only recorded steps with optimal path marking
      visualSteps.forEach((step) => {
        step.nodes.forEach((stepNode) => {
          const originalNode = allNodes.find((n) => n.id === stepNode.id);
          if (originalNode && originalNode.isOnOptimalPath) {
            stepNode.isOnOptimalPath = true;
            if (
              stepNode.status !== "exploring" &&
              stepNode.status !== "pruned"
            ) {
              stepNode.status = "optimal";
            }
          }
        });
      });
    }

    const totalCombinations = Math.pow(2, n);
    const pruningEfficiency = ((nodesPruned / totalCombinations) * 100).toFixed(
      2,
    );

    return {
      selectedAssets: bestSelection,
      totalReturn: maxProfit,
      totalCost: bestSelection.reduce((sum, a) => sum + a.cost, 0),
      stats: {
        nodesExplored,
        nodesPruned,
        totalCombinations,
        pruningEfficiency,
      },
      visualSteps,
      sortedAssets,
    };
  };

  const runOptimization = () => {
    const optimizationResult = branchAndBoundVisualized(assets, budget);
    setResult(optimizationResult);
    setStats(optimizationResult.stats);
    setTreeNodes(optimizationResult.visualSteps);
    setCurrentStep(0);
    // Center view on root node
    setPanOffset({ x: -1400, y: 0 });
    setZoom(1);
  };

  const startAnimation = () => {
    setIsAnimating(true);
    setCurrentStep(0);
  };

  const stopAnimation = () => {
    setIsAnimating(false);
    if (animationRef.current) {
      clearTimeout(animationRef.current);
    }
  };

  const stepForward = () => {
    if (currentStep < treeNodes.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const stepBackward = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const skipToEnd = () => {
    setCurrentStep(treeNodes.length - 1);
    setIsAnimating(false);
  };

  const handleMouseDown = (e) => {
    if (e.button === 0) {
      // Left mouse button
      setIsPanning(true);
      setStartPan({
        x: e.clientX - panOffset.x,
        y: e.clientY - panOffset.y,
      });
    }
  };

  const handleMouseMove = (e) => {
    if (isPanning) {
      setPanOffset({
        x: e.clientX - startPan.x,
        y: e.clientY - startPan.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom((prevZoom) => Math.min(Math.max(0.5, prevZoom * delta), 3));
  };

  const resetView = () => {
    // Center on root node
    setPanOffset({ x: -1400, y: 0 });
    setZoom(1);
  };

  React.useEffect(() => {
    if (isAnimating && currentStep < treeNodes.length - 1) {
      animationRef.current = setTimeout(() => {
        setCurrentStep((prev) => prev + 1);
      }, animationSpeed);
    } else if (currentStep >= treeNodes.length - 1) {
      setIsAnimating(false);
    }
    return () => {
      if (animationRef.current) clearTimeout(animationRef.current);
    };
  }, [isAnimating, currentStep, treeNodes.length, animationSpeed]);

  useEffect(() => {
    const svg = svgRef.current;
    if (svg) {
      svg.addEventListener("wheel", handleWheel, { passive: false });
      return () => svg.removeEventListener("wheel", handleWheel);
    }
  }, []);

  const addAsset = () => {
    const newId = Math.max(...assets.map((a) => a.id), 0) + 1;
    setAssets([
      ...assets,
      {
        id: newId,
        name: `Asset ${newId}`,
        cost: 100,
        expectedReturn: 30,
      },
    ]);
  };

  const removeAsset = (id) => {
    setAssets(assets.filter((a) => a.id !== id));
  };

  const updateAsset = (id, field, value) => {
    setAssets(assets.map((a) => (a.id === id ? { ...a, [field]: value } : a)));
  };

  const generateRandomAssets = (count) => {
    const companies = ["Tech", "Finance", "Health", "Energy", "Retail"];
    const newAssets = Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      name: companies[i % companies.length] + (i + 1),
      cost: Math.floor(Math.random() * 300) + 50,
      expectedReturn: Math.floor(Math.random() * 100) + 20,
    }));
    setAssets(newAssets);
    setResult(null);
    setStats(null);
    setTreeNodes([]);
    setCurrentStep(0);
  };

  const currentStepData = treeNodes[currentStep];
  const performanceData = stats
    ? [
        { name: "Explored", value: stats.nodesExplored },
        { name: "Pruned", value: stats.nodesPruned },
      ]
    : [];

  const getNodeColor = (status, isOnOptimalPath) => {
    if (isOnOptimalPath) return "#10b981"; // Green for optimal path
    switch (status) {
      case "exploring":
        return "#3b82f6";
      case "pruned":
        return "#ef4444";
      case "optimal":
        return "#10b981";
      case "feasible":
        return "#8b5cf6";
      default:
        return "#6b7280";
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-6">
          <div className="flex items-center justify-center gap-3 mb-3">
            <Briefcase className="w-10 h-10 text-slate-400" />
            <h1 className="text-3xl font-bold text-slate-100">
              Portfolio Optimizer
            </h1>
          </div>
          <p className="text-slate-400">Branch-and-Bound Visualization</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Panel - Controls */}
          <div className="space-y-4">
            <div className="bg-slate-900 rounded-xl p-4 border border-slate-700">
              <h3 className="text-slate-100 font-semibold mb-3">Controls</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-slate-300 mb-2 text-sm">
                    Budget ($)
                  </label>
                  <input
                    type="number"
                    value={budget}
                    onChange={(e) => setBudget(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 text-slate-100 border border-slate-700 focus:outline-none focus:border-slate-500"
                  />
                </div>
                <button
                  onClick={runOptimization}
                  disabled={assets.length === 0}
                  className="w-full bg-slate-700 text-slate-100 px-4 py-2 rounded-lg font-semibold hover:bg-slate-600 transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  Run Algorithm
                </button>
                <button
                  onClick={() => generateRandomAssets(4)}
                  className="w-full bg-slate-800 text-slate-100 px-4 py-2 rounded-lg hover:bg-slate-700 transition flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4" />
                  Generate Assets
                </button>
              </div>
            </div>

            {treeNodes.length > 0 && (
              <div className="bg-slate-900 rounded-xl p-4 border border-slate-700">
                <h3 className="text-slate-100 font-semibold mb-3">Animation</h3>
                <div className="space-y-3">
                  <div className="flex gap-2">
                    {!isAnimating ? (
                      <button
                        onClick={startAnimation}
                        className="flex-1 bg-green-700 text-slate-100 px-3 py-2 rounded-lg hover:bg-green-600 transition flex items-center justify-center gap-2"
                      >
                        <Play className="w-4 h-4" />
                        Play
                      </button>
                    ) : (
                      <button
                        onClick={stopAnimation}
                        className="flex-1 bg-orange-700 text-slate-100 px-3 py-2 rounded-lg hover:bg-orange-600 transition flex items-center justify-center gap-2"
                      >
                        <Pause className="w-4 h-4" />
                        Pause
                      </button>
                    )}
                    <button
                      onClick={skipToEnd}
                      className="flex-1 bg-slate-700 text-slate-100 px-3 py-2 rounded-lg hover:bg-slate-600 transition flex items-center justify-center gap-2"
                    >
                      <SkipForward className="w-4 h-4" />
                      End
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={stepBackward}
                      disabled={currentStep === 0}
                      className="flex-1 bg-slate-700 text-slate-100 px-3 py-2 rounded-lg hover:bg-slate-600 transition disabled:opacity-50"
                    >
                      ← Back
                    </button>
                    <button
                      onClick={stepForward}
                      disabled={currentStep >= treeNodes.length - 1}
                      className="flex-1 bg-slate-700 text-slate-100 px-3 py-2 rounded-lg hover:bg-slate-600 transition disabled:opacity-50"
                    >
                      Next →
                    </button>
                  </div>
                  <div>
                    <label className="block text-slate-300 mb-2 text-sm">
                      Speed (ms)
                    </label>
                    <input
                      type="range"
                      min="100"
                      max="2000"
                      step="100"
                      value={animationSpeed}
                      onChange={(e) =>
                        setAnimationSpeed(Number(e.target.value))
                      }
                      className="w-full"
                    />
                    <div className="text-slate-100 text-sm text-center">
                      {animationSpeed}ms
                    </div>
                  </div>
                  <div className="text-slate-100 text-sm text-center">
                    Step {currentStep + 1} / {treeNodes.length}
                  </div>
                </div>
              </div>
            )}

            <div className="bg-slate-900 rounded-xl p-4 border border-slate-700">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-slate-100 font-semibold">Assets</h3>
                <button
                  onClick={addAsset}
                  className="bg-slate-700 text-slate-100 px-3 py-1 rounded text-sm hover:bg-slate-600"
                >
                  + Add
                </button>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {assets.map((asset) => (
                  <div
                    key={asset.id}
                    className="bg-slate-800 p-3 rounded-lg border border-slate-700"
                  >
                    <input
                      type="text"
                      value={asset.name}
                      onChange={(e) =>
                        updateAsset(asset.id, "name", e.target.value)
                      }
                      className="w-full px-2 py-1 rounded bg-slate-900 text-slate-100 border border-slate-700 focus:outline-none text-sm mb-2"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-xs text-slate-400">Cost</label>
                        <input
                          type="number"
                          value={asset.cost}
                          onChange={(e) =>
                            updateAsset(
                              asset.id,
                              "cost",
                              Number(e.target.value),
                            )
                          }
                          className="w-full px-2 py-1 rounded bg-slate-900 text-slate-100 border border-slate-700 focus:outline-none text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-slate-400">Return</label>
                        <input
                          type="number"
                          value={asset.expectedReturn}
                          onChange={(e) =>
                            updateAsset(
                              asset.id,
                              "expectedReturn",
                              Number(e.target.value),
                            )
                          }
                          className="w-full px-2 py-1 rounded bg-slate-900 text-slate-100 border border-slate-700 focus:outline-none text-sm"
                        />
                      </div>
                      <button
                        onClick={() => removeAsset(asset.id)}
                        className="bg-red-900 text-slate-100 px-2 py-1 rounded hover:bg-red-800 transition text-xs mt-4"
                      >
                        Del
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Middle Panel - Tree Visualization */}
          <div className="lg:col-span-2 bg-slate-900 rounded-xl p-6 border border-slate-700">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-slate-100 font-semibold">Decision Tree</h3>
              <div className="flex gap-2 items-center">
                <div className="text-slate-400 text-sm flex items-center gap-2">
                  <Move className="w-4 h-4" />
                  <span>Drag to pan • Scroll to zoom</span>
                </div>
                <button
                  onClick={resetView}
                  className="bg-slate-700 text-slate-100 px-3 py-1 rounded hover:bg-slate-600 transition flex items-center gap-2 text-sm"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset View
                </button>
              </div>
            </div>

            {currentStepData && (
              <div className="mb-4 bg-slate-800 p-3 rounded-lg border border-slate-700">
                <div className="text-slate-400 text-sm mb-1">
                  Current Action:
                </div>
                <div className="text-slate-100 font-semibold">
                  {currentStepData.action}
                </div>
                <div className="text-green-400 text-sm mt-1">
                  Best Profit So Far: ${currentStepData.maxProfit}
                </div>
              </div>
            )}

            <div
              ref={svgRef}
              className="bg-slate-950 rounded-lg p-4 overflow-hidden relative select-none"
              style={{
                height: "600px",
                width: "100%",
                cursor: isPanning ? "grabbing" : "grab",
              }}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
            >
              <svg
                width="5000"
                height="1200"
                viewBox="0 0 5000 1200"
                style={{
                  transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom})`,
                  transformOrigin: "center center",
                  transition: isPanning ? "none" : "transform 0.1s ease-out",
                }}
              >
                {/* Draw edges */}
                {currentStepData?.nodes.map((node) => {
                  if (node.parentId !== null) {
                    const parent = currentStepData.nodes.find(
                      (n) => n.id === node.parentId,
                    );
                    if (parent) {
                      const isOptimalEdge =
                        node.isOnOptimalPath && parent.isOnOptimalPath;
                      return (
                        <line
                          key={`edge-${node.id}`}
                          x1={parent.x}
                          y1={parent.y}
                          x2={node.x}
                          y2={node.y}
                          stroke={
                            isOptimalEdge
                              ? "#10b981"
                              : node.included
                                ? "#10b981"
                                : "#ef4444"
                          }
                          strokeWidth={isOptimalEdge ? "3" : "2"}
                          opacity={isOptimalEdge ? "1" : "0.6"}
                        />
                      );
                    }
                  }
                  return null;
                })}

                {/* Draw nodes */}
                {currentStepData?.nodes.map((node) => (
                  <g key={`node-${node.id}`}>
                    {/* Main circle */}
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r="30"
                      fill={getNodeColor(node.status, node.isOnOptimalPath)}
                      stroke={node.isOnOptimalPath ? "#10b981" : "#475569"}
                      strokeWidth={node.isOnOptimalPath ? "3" : "2"}
                      opacity={node.status === "pending" ? 0.4 : 0.9}
                    />

                    {/* Node number inside circle */}
                    <text
                      x={node.x}
                      y={node.y + 5}
                      textAnchor="middle"
                      fill="white"
                      fontSize="16"
                      fontWeight="bold"
                    >
                      {node.nodeNumber}
                    </text>

                    {/* Decision label above node */}
                    {node.level >= 0 && (
                      <text
                        x={node.x}
                        y={node.y - 45}
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize="11"
                        fontWeight="bold"
                      >
                        x{node.level + 1}={node.included ? "1" : "0"}
                      </text>
                    )}

                    {/* Cost and Upper bound box to the right */}
                    <g transform={`translate(${node.x + 40}, ${node.y - 25})`}>
                      <rect
                        x="0"
                        y="0"
                        width="40"
                        height="50"
                        fill="#1e293b"
                        stroke="#475569"
                        strokeWidth="1.5"
                        rx="4"
                      />
                      <text
                        x="5"
                        y="15"
                        fill="#94a3b8"
                        fontSize="10"
                        fontWeight="bold"
                      >
                        c
                      </text>
                      <text
                        x="15"
                        y="15"
                        fill="white"
                        fontSize="11"
                        fontWeight="bold"
                      >
                        {node.profit}
                      </text>
                      <line
                        x1="0"
                        y1="25"
                        x2="40"
                        y2="25"
                        stroke="#475569"
                        strokeWidth="1"
                      />
                      <text
                        x="5"
                        y="40"
                        fill="#94a3b8"
                        fontSize="10"
                        fontWeight="bold"
                      >
                        u
                      </text>
                      <text
                        x="15"
                        y="40"
                        fill="white"
                        fontSize="11"
                        fontWeight="bold"
                      >
                        {node.bound > 0 ? Math.round(node.bound) : node.profit}
                      </text>
                    </g>
                  </g>
                ))}
              </svg>
            </div>

            <div className="mt-4 grid grid-cols-5 gap-2 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-gray-500"></div>
                <span className="text-slate-400">Pending</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-blue-500"></div>
                <span className="text-slate-400">Exploring</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-purple-500"></div>
                <span className="text-slate-400">Feasible</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-green-500"></div>
                <span className="text-slate-400">Optimal</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full bg-red-500"></div>
                <span className="text-slate-400">Pruned</span>
              </div>
            </div>
          </div>
        </div>

        {/* Results */}
        {result && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-900 rounded-xl p-6 border border-slate-700">
              <h3 className="text-slate-100 font-semibold mb-4">
                Optimal Portfolio
              </h3>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-green-900 p-4 rounded-lg border border-green-700">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="w-5 h-5 text-green-400" />
                    <span className="text-green-300 text-sm">Return</span>
                  </div>
                  <p className="text-2xl font-bold text-slate-100">
                    ${result.totalReturn}
                  </p>
                </div>
                <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="w-5 h-5 text-slate-400" />
                    <span className="text-slate-300 text-sm">Cost</span>
                  </div>
                  <p className="text-2xl font-bold text-slate-100">
                    ${result.totalCost}
                  </p>
                </div>
              </div>

              <div className="mb-4">
                <h4 className="text-slate-300 font-semibold mb-2 text-sm">
                  Selected Assets:
                </h4>
                <div className="space-y-2">
                  {result.selectedAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="bg-slate-800 p-3 rounded-lg border border-green-700"
                    >
                      <div className="flex justify-between items-center">
                        <span className="text-slate-100 font-medium">
                          {asset.name}
                        </span>
                        <div className="text-right">
                          <div className="text-green-400 font-semibold">
                            +${asset.expectedReturn}
                          </div>
                          <div className="text-slate-400 text-sm">
                            ${asset.cost}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-slate-300 font-semibold mb-2 text-sm">
                  Decision Variables:
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {result.sortedAssets?.map((asset, idx) => {
                    const isSelected = result.selectedAssets.some(
                      (s) => s.id === asset.id,
                    );
                    return (
                      <div
                        key={asset.id}
                        className={`p-2 rounded border text-sm ${
                          isSelected
                            ? "bg-green-900/50 border-green-700 text-green-300"
                            : "bg-slate-800 border-slate-700 text-slate-400"
                        }`}
                      >
                        <span className="font-mono">
                          x{idx + 1} = {isSelected ? "1" : "0"}
                        </span>
                        <span className="ml-2 text-xs">({asset.name})</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="bg-slate-900 rounded-xl p-6 border border-slate-700">
              <h3 className="text-slate-100 font-semibold mb-4">
                Performance Stats
              </h3>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
                  <div className="text-slate-400 text-sm">Nodes Explored</div>
                  <div className="text-xl font-bold text-slate-100">
                    {stats.nodesExplored}
                  </div>
                </div>
                <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
                  <div className="text-slate-400 text-sm">Nodes Pruned</div>
                  <div className="text-xl font-bold text-slate-100">
                    {stats.nodesPruned}
                  </div>
                </div>
                <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
                  <div className="text-slate-400 text-sm">
                    Total Combinations
                  </div>
                  <div className="text-xl font-bold text-slate-100">
                    {stats.totalCombinations}
                  </div>
                </div>
                <div className="bg-slate-800 p-3 rounded-lg border border-slate-700">
                  <div className="text-slate-400 text-sm">
                    Pruning Efficiency
                  </div>
                  <div className="text-xl font-bold text-slate-100">
                    {stats.pruningEfficiency}%
                  </div>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={150}>
                <BarChart data={performanceData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                  <XAxis dataKey="name" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1e293b",
                      border: "1px solid #475569",
                    }}
                  />
                  <Bar dataKey="value" fill="#64748b" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PortfolioOptimizer;
