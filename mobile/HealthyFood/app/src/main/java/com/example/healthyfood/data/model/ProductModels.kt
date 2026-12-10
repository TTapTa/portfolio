package com.example.healthyfood.data.model

import com.google.gson.annotations.SerializedName

data class WordPressProduct(
    val id: Int,
    val title: Rendered,
    val excerpt: Rendered,
    val content: Rendered,
    @SerializedName("featured_media")
    val featuredMedia: Int,
    val acf: ProductACF?,
    @SerializedName("_embedded")
    val embedded: Embedded?
)

data class ProductACF(
    val calories: Double?,
    val protein: Double?,
    val fats: Double?,
    val carbohydrates: Double?,
    val season: String?,
    val benefits: String?,
    val contraindications: String?
)