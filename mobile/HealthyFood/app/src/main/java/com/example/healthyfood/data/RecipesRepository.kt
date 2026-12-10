package com.example.healthyfood.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.util.Log
import com.example.healthyfood.R
import com.example.healthyfood.ui.recipes.Recipe
import com.example.healthyfood.data.api.RetrofitClient
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

object RecipesRepository {

    private const val PREFS_CACHE = "recipe_cache_prefs"
    private const val KEY_JSON = "cached_recipes_json"
    private const val KEY_TIME = "cache_timestamp"
    private const val CACHE_HOURS = 24
    private const val PREFS_FAV_CACHE = "fav_cache_prefs"
    private const val KEY_FAV_JSON = "cached_fav_recipes_json"

    fun getActualFavorites(context: Context, allRecipes: List<Recipe>): List<Recipe> {
        val prefs = context.getSharedPreferences("favorites", Context.MODE_PRIVATE)
        return allRecipes.filter { recipe ->
            prefs.getBoolean("fav_${recipe.id}", false)
        }.map { it.copy(isFavorite = true) }
    }

    fun updateFavoriteCache(context: Context) {
        val prefs = context.getSharedPreferences("favorites", Context.MODE_PRIVATE)
        val favoriteIds = prefs.all.keys
            .filter { it.startsWith("fav_") && prefs.getBoolean(it, false) }
            .mapNotNull { it.removePrefix("fav_").toIntOrNull() }

        if (favoriteIds.isEmpty()) {
            clearFavoriteCache(context)
            return
        }

        val cachedRecipes = getFromCache(context) ?: return
        val favRecipes = cachedRecipes.filter { it.id in favoriteIds }.map { it.copy(isFavorite = true) }
        saveFavoriteRecipesCache(context, favRecipes)
    }

    fun saveFavoriteRecipesCache(context: Context, recipes: List<Recipe>) {
        val prefs = context.getSharedPreferences("fav_cache_prefs", Context.MODE_PRIVATE)
        prefs.edit().putString("cached_fav_recipes_json", Gson().toJson(recipes)).apply()
    }

    fun getFavoriteRecipesCache(context: Context): List<Recipe>? {
        val prefs = context.getSharedPreferences("fav_cache_prefs", Context.MODE_PRIVATE)
        val json = prefs.getString("cached_fav_recipes_json", null)
        return json?.let {
            val type = object : TypeToken<List<Recipe>>() {}.type
            Gson().fromJson<List<Recipe>>(it, type).map { it.copy(isFavorite = true) }
        }
    }

    fun clearFavoriteCache(context: Context) {
        context.getSharedPreferences("fav_cache_prefs", Context.MODE_PRIVATE).edit().clear().apply()
    }

    fun isNetworkAvailable(context: Context): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return false
        val capabilities = cm.getNetworkCapabilities(network) ?: return false
        return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    fun clearCache(context: Context) {
        context.getSharedPreferences(PREFS_CACHE, Context.MODE_PRIVATE).edit().clear().apply()
    }

    fun getAllRecipes(context: Context): List<Recipe> {
        return listOf(

        )
    }

    fun getFavorites(context: Context): List<Recipe> {
        return getAllRecipes(context).filter { it.isFavorite }
    }

    fun loadFavoriteState(context: Context, id: Int): Boolean {
        val prefs = context.getSharedPreferences("favorites", Context.MODE_PRIVATE)
        return prefs.getBoolean("fav_$id", false)
    }

    fun saveFavoriteState(context: Context, id: Int, isFavorite: Boolean) {
        val prefs = context.getSharedPreferences("favorites", Context.MODE_PRIVATE)
        prefs.edit().putBoolean("fav_$id", isFavorite).apply()
    }

    private fun saveToCache(context: Context, recipes: List<Recipe>) {
        val prefs = context.getSharedPreferences(PREFS_CACHE, Context.MODE_PRIVATE)
        prefs.edit()
            .putString(KEY_JSON, Gson().toJson(recipes))
            .putLong(KEY_TIME, System.currentTimeMillis())
            .apply()
    }

    private fun getFromCache(context: Context): List<Recipe>? {
        val prefs = context.getSharedPreferences(PREFS_CACHE, Context.MODE_PRIVATE)
        val isValid = (System.currentTimeMillis() - prefs.getLong(KEY_TIME, 0)) < CACHE_HOURS * 60 * 60 * 1000
        return if (isValid) {
            prefs.getString(KEY_JSON, null)?.let {
                val type = object : TypeToken<List<Recipe>>() {}.type
                Gson().fromJson<List<Recipe>>(it, type).map { it.apply { isFavorite = loadFavoriteState(context, id) } }
            }
        } else null
    }

    suspend fun fetchRecipesFromApi(context: Context): List<Recipe> {
        val cached = getFromCache(context)
        if (!cached.isNullOrEmpty()) return cached

        return withContext(Dispatchers.IO) {
            try {
                val wpRecipes = RetrofitClient.apiService.getRecipes()
                val recipes = wpRecipes.map { wp ->
                    Recipe(
                        id = wp.id,
                        title = wp.title.rendered.replace(Regex("<[^>]*>"), "").trim(),
                        description = wp.excerpt.rendered.replace(Regex("<[^>]*>"), "").take(100).trim() + "...",
                        imageRes = 0,
                        imageUrl = wp.embedded?.featuredMedia?.firstOrNull()?.sourceUrl,
                        ingredients = parseStringToList(wp.acf?.ingredients),
                        steps = parseStringToList(wp.acf?.steps),
                        calories = wp.acf?.calories?.toIntOrNull() ?: 0,
                        proteins = wp.acf?.protein?.toIntOrNull() ?: 0,
                        fats = wp.acf?.fat?.toIntOrNull() ?: 0,
                        carbs = wp.acf?.carbs?.toIntOrNull() ?: 0,
                        isFavorite = loadFavoriteState(context, wp.id)
                    )
                }
                saveToCache(context, recipes)
                recipes
            } catch (e: Exception) {
                emptyList()
            }
        }
    }

    private fun parseStringToList(text: String?): List<String> {
        if (text.isNullOrEmpty()) return emptyList()
        return text.split("\n", "\r\n").filter { it.isNotBlank() }
    }
}