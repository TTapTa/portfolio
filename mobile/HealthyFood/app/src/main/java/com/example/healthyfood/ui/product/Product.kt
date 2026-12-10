package com.example.healthyfood.ui.product

import java.io.Serializable

data class Product(
    val id: Int,
    val title: String,
    val description: String,
    val imageRes: Int = 0,
    val imageUrl: String? = null,
    val calories: Int = 0,
    val proteins: Int = 0,
    val fats: Int = 0,
    val carbs: Int = 0,
    val season: String = "",
    val benefits: String = "",
    val contraindications: String = "",
    val fullDescription: String = ""
) : Serializable