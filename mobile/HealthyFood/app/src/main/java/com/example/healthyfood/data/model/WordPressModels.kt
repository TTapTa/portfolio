package com.example.healthyfood.data.model

import com.google.gson.annotations.SerializedName

// Основной класс рецепта из WordPress API
data class WordPressRecipe(
    val id: Int,
    val title: Rendered,
    val excerpt: Rendered,
    val acf: ACF?,
    @SerializedName("_embedded")
    val embedded: Embedded?
)

// Класс для полей с HTML (заголовок, описание)
data class Rendered(val rendered: String)

// ACF поля (КБЖУ, ингредиенты, шаги)
data class ACF(
    val ingredients: String?,
    val steps: String?,
    @SerializedName("recipe_calories") val calories: String?,
    @SerializedName("recipe_protein") val protein: String?,
    @SerializedName("recipe_fat") val fat: String?,
    @SerializedName("recipe_carbs") val carbs: String?
)

// Встроенные данные (картинки)
data class Embedded(
    @SerializedName("wp:featuredmedia")
    val featuredMedia: List<Media>?
)

// Медиа (картинка рецепта)
data class Media(
    @SerializedName("source_url")
    val sourceUrl: String
)