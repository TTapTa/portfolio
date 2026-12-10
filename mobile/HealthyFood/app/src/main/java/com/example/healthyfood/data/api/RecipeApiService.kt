package com.example.healthyfood.data.api

import com.example.healthyfood.data.model.WordPressProduct
import com.example.healthyfood.data.model.WordPressRecipe
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.GET
import retrofit2.http.Path
import retrofit2.http.Query

interface RecipeApiService {

    @GET("wp/v2/posts")
    suspend fun getRecipes(
        @Query("per_page") perPage: Int = 50,
        @Query("_embed") embed: Boolean = true
    ): List<WordPressRecipe>

    @GET("wp/v2/posts/{id}")
    suspend fun getRecipeById(
        @Path("id") id: Int,
        @Query("_embed") embed: Boolean = true
    ): WordPressRecipe

    @GET("wp/v2/products")
    suspend fun getProducts(
        @Query("per_page") perPage: Int = 60,
        @Query("_embed") embed: Boolean = true
    ): List<WordPressProduct>

    @GET("wp/v2/products/{id}")
    suspend fun getProductById(
        @Path("id") id: Int,
        @Query("_embed") embed: Boolean = true
    ): WordPressProduct
}

object RetrofitClient {
    private const val BASE_URL = "http://healthyfood.press/wp-json/"

    val apiService: RecipeApiService by lazy {
        val logging = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BODY
        }

        val client = OkHttpClient.Builder()
            .addInterceptor(logging)
            .connectTimeout(30, java.util.concurrent.TimeUnit.SECONDS)
            .readTimeout(30, java.util.concurrent.TimeUnit.SECONDS)
            .build()

        Retrofit.Builder()
            .baseUrl(BASE_URL)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(RecipeApiService::class.java)
    }
}