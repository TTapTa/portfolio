package com.example.healthyfood.ui.recipes

import java.io.Serializable

data class Recipe(
    val id: Int,
    val title: String,
    val description: String,
    val imageRes: Int,
    val imageUrl: String? = null,
    val ingredients: List<String> = emptyList(),
    val steps: List<String> = emptyList(),
    val calories: Int = 0,
    val proteins: Int = 0,
    val fats: Int = 0,
    val carbs: Int = 0,
    var isFavorite: Boolean = false
) : Serializable

