package com.marketmotion.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MarketMotionTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    MarketMotionApp()
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MarketMotionApp(viewModel: MarketViewModel = viewModel()) {
    var showMenu by remember { mutableStateOf(false) }
    var showQuickActions by remember { mutableStateOf(false) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Market Motion") },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                    titleContentColor = MaterialTheme.colorScheme.onPrimaryContainer
                ),
                navigationIcon = {
                    Row {
                        IconButton(
                            onClick = { viewModel.undo() },
                            enabled = viewModel.canUndo
                        ) {
                            Icon(Icons.Default.Undo, "Undo")
                        }
                        IconButton(
                            onClick = { viewModel.redo() },
                            enabled = viewModel.canRedo
                        ) {
                            Icon(Icons.Default.Redo, "Redo")
                        }
                    }
                },
                actions = {
                    IconButton(onClick = { showMenu = true }) {
                        Icon(Icons.Default.MoreVert, "Menu")
                    }
                    DropdownMenu(
                        expanded = showMenu,
                        onDismissRequest = { showMenu = false }
                    ) {
                        DropdownMenuItem(
                            text = { Text("Quick actions") },
                            leadingIcon = { Icon(Icons.Default.BoltOutlined, null) },
                            onClick = {
                                showMenu = false
                                showQuickActions = true
                            }
                        )
                        Divider()
                        DropdownMenuItem(
                            text = { Text("Reset market") },
                            leadingIcon = { Icon(Icons.Default.RestartAlt, null) },
                            onClick = {
                                showMenu = false
                                viewModel.reset()
                            }
                        )
                        DropdownMenuItem(
                            text = { Text(if (viewModel.comparisonMode) "Exit comparison" else "Compare before/after") },
                            leadingIcon = { Icon(Icons.Default.CompareArrows, null) },
                            onClick = {
                                showMenu = false
                                viewModel.toggleComparisonMode()
                            }
                        )
                        DropdownMenuItem(
                            text = { Text("Export diagram") },
                            leadingIcon = { Icon(Icons.Default.Share, null) },
                            onClick = {
                                showMenu = false
                                // TODO: Implement export
                            }
                        )
                    }
                }
            )
        }
    ) { paddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
        ) {
            Text(
                "Market Motion for Android",
                modifier = Modifier.padding(16.dp),
                style = MaterialTheme.typography.headlineSmall
            )

            if (viewModel.comparisonMode) {
                Text(
                    "Comparison Mode Active",
                    modifier = Modifier.padding(horizontal = 16.dp),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.primary
                )
            }

            Text(
                "Full UI implementation pending - features available:\n" +
                "• Undo/Redo (${if (viewModel.canUndo) "enabled" else "disabled"})\n" +
                "• Comparison mode (${if (viewModel.comparisonMode) "ON" else "OFF"})\n" +
                "• Quick actions\n" +
                "• Extended shift range (-60 to +60)",
                modifier = Modifier.padding(16.dp),
                style = MaterialTheme.typography.bodyMedium
            )
        }
    }

    if (showQuickActions) {
        QuickActionsSheet(
            viewModel = viewModel,
            onDismiss = { showQuickActions = false }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QuickActionsSheet(viewModel: MarketViewModel, onDismiss: () -> Unit) {
    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp)
        ) {
            Text(
                "Quick actions",
                style = MaterialTheme.typography.titleLarge,
                modifier = Modifier.padding(bottom = 16.dp)
            )

            OutlinedButton(
                onClick = {
                    viewModel.imposeTax()
                    onDismiss()
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Default.ArrowUpward, null, Modifier.padding(end = 8.dp))
                Text("Impose tax")
            }

            Spacer(Modifier.height(8.dp))

            OutlinedButton(
                onClick = {
                    viewModel.imposeSubsidy()
                    onDismiss()
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Default.ArrowDownward, null, Modifier.padding(end = 8.dp))
                Text("Impose subsidy")
            }

            Spacer(Modifier.height(8.dp))

            OutlinedButton(
                onClick = {
                    viewModel.increaseDemand()
                    onDismiss()
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Default.TrendingUp, null, Modifier.padding(end = 8.dp))
                Text("Increase demand")
            }

            Spacer(Modifier.height(8.dp))

            OutlinedButton(
                onClick = {
                    viewModel.reduceCost()
                    onDismiss()
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Default.TrendingDown, null, Modifier.padding(end = 8.dp))
                Text("Reduce production cost")
            }

            Spacer(Modifier.height(32.dp))
        }
    }
}
