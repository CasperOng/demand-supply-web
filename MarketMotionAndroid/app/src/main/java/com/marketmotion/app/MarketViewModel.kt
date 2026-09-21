package com.marketmotion.app

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel

enum class AreaView {
    COMPONENTS, CS, PS, TSS, GOVERNMENT, DWL
}

class MarketViewModel : ViewModel() {
    var demands by mutableStateOf(listOf(EconomicsCalculator.initialDemand.copy()))
    var supplies by mutableStateOf(listOf(EconomicsCalculator.initialSupply.copy()))
    var activeDemandId by mutableStateOf(1)
    var activeSupplyId by mutableStateOf(1)
    var policy by mutableStateOf(PolicyType.NONE)
    var policyAmount by mutableStateOf(0.0)
    var showSurplus by mutableStateOf(true)
    var showGrid by mutableStateOf(true)
    var examMode by mutableStateOf(true)
    var areaView by mutableStateOf(AreaView.COMPONENTS)
    private var nextDemandId = 2
    private var nextSupplyId = 2

    val baseline: MarketModel = EconomicsCalculator.calculateMarket(
        EconomicsCalculator.initialDemand,
        EconomicsCalculator.initialSupply
    )

    val activeDemand: Curve
        get() = demands.find { it.id == activeDemandId } ?: demands[0]

    val activeSupply: Curve
        get() = supplies.find { it.id == activeSupplyId } ?: supplies[0]

    fun getModel(): MarketModel {
        return EconomicsCalculator.calculateMarket(activeDemand, activeSupply, policy, policyAmount)
    }

    fun updateActiveDemand(updater: (Curve) -> Curve) {
        demands = demands.map { if (it.id == activeDemandId) updater(it) else it }
    }

    fun updateActiveSupply(updater: (Curve) -> Curve) {
        supplies = supplies.map { if (it.id == activeSupplyId) updater(it) else it }
    }

    fun addDemand() {
        val previous = activeDemand
        val next = previous.copy(
            id = nextDemandId++,
            shift = (previous.shift + 8).coerceIn(-20.0, 20.0)
        )
        demands = demands + next
        activeDemandId = next.id
    }

    fun addSupply() {
        val previous = activeSupply
        val next = previous.copy(
            id = nextSupplyId++,
            shift = (previous.shift - 8).coerceIn(-20.0, 20.0)
        )
        supplies = supplies + next
        activeSupplyId = next.id
    }

    fun removeDemand(id: Int) {
        if (demands.size <= 1) return
        val index = demands.indexOfFirst { it.id == id }
        demands = demands.filter { it.id != id }
        if (activeDemandId == id) {
            activeDemandId = demands[minOf(index, demands.size - 1)].id
        }
    }

    fun removeSupply(id: Int) {
        if (supplies.size <= 1) return
        val index = supplies.indexOfFirst { it.id == id }
        supplies = supplies.filter { it.id != id }
        if (activeSupplyId == id) {
            activeSupplyId = supplies[minOf(index, supplies.size - 1)].id
        }
    }

    fun reset() {
        demands = listOf(EconomicsCalculator.initialDemand.copy())
        supplies = listOf(EconomicsCalculator.initialSupply.copy())
        activeDemandId = 1
        activeSupplyId = 1
        policy = PolicyType.NONE
        policyAmount = 0.0
        showSurplus = true
        showGrid = true
        nextDemandId = 2
        nextSupplyId = 2
        areaView = AreaView.COMPONENTS
    }
}
