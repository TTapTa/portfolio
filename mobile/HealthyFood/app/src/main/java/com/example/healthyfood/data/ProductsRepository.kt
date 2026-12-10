package com.example.healthyfood.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.util.Log
import com.example.healthyfood.data.api.RetrofitClient
import com.example.healthyfood.data.model.WordPressProduct
import com.example.healthyfood.ui.product.Product
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

object ProductsRepository {

    private const val PREFS_CACHE = "product_cache_prefs"
    private const val KEY_JSON = "cached_products_json"
    private const val KEY_TIME = "cache_timestamp"
    private const val CACHE_HOURS = 24

    fun isNetworkAvailable(context: Context): Boolean {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = cm.activeNetwork ?: return false
        val capabilities = cm.getNetworkCapabilities(network) ?: return false
        return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    fun clearCache(context: Context) {
        context.getSharedPreferences(PREFS_CACHE, Context.MODE_PRIVATE).edit().clear().apply()
    }

    private fun saveToCache(context: Context, products: List<Product>) {
        val prefs = context.getSharedPreferences(PREFS_CACHE, Context.MODE_PRIVATE)
        prefs.edit()
            .putString(KEY_JSON, Gson().toJson(products))
            .putLong(KEY_TIME, System.currentTimeMillis())
            .apply()
    }

    private fun getFromCache(context: Context): List<Product>? {
        val prefs = context.getSharedPreferences(PREFS_CACHE, Context.MODE_PRIVATE)
        val isValid = (System.currentTimeMillis() - prefs.getLong(KEY_TIME, 0)) < CACHE_HOURS * 60 * 60 * 1000
        return if (isValid) {
            prefs.getString(KEY_JSON, null)?.let {
                val type = object : TypeToken<List<Product>>() {}.type
                Gson().fromJson<List<Product>>(it, type)
            }
        } else null
    }

    suspend fun fetchProductsFromApi(context: Context): List<Product> {
        val cached = getFromCache(context)
        if (!cached.isNullOrEmpty()) {
            Log.d("ProductApp", "Загружено из кэша (${cached.size} продуктов)")
            return cached
        }

        return withContext(Dispatchers.IO) {
            try {
                Log.d("ProductApp", "Загрузка продуктов с сайта...")
                val wpProducts = RetrofitClient.apiService.getProducts()

                val products = wpProducts.map { wp ->
                    val excerpt = wp.excerpt?.rendered?.replace(Regex("<[^>]*>"), "")?.trim() ?: ""
                    val fullDesc = wp.content?.rendered?.replace(Regex("<[^>]*>"), "")?.trim() ?: ""
                    val descText = if (excerpt.isNotEmpty()) excerpt else fullDesc

                    Product(
                        id = wp.id,
                        title = (wp.title?.rendered ?: "Без названия").replace(Regex("<[^>]*>"), "").trim(),
                        description = if (descText.length > 100) descText.take(100) + "..." else descText,
                        imageUrl = wp.embedded?.featuredMedia?.firstOrNull()?.sourceUrl,
                        calories = wp.acf?.calories?.toInt() ?: 0,
                        proteins = wp.acf?.protein?.toInt() ?: 0,
                        fats = wp.acf?.fats?.toInt() ?: 0,
                        carbs = wp.acf?.carbohydrates?.toInt() ?: 0,
                        season = wp.acf?.season ?: "",
                        benefits = wp.acf?.benefits ?: "",
                        contraindications = wp.acf?.contraindications ?: "",
                        fullDescription = fullDesc
                    )
                }

                saveToCache(context, products)
                products
            } catch (e: Exception) {
                Log.e("ProductApp", "Ошибка загрузки: ${e.message}", e)
                emptyList()
            }
        }
    }
}