package com.example.healthyfood.ui.favorites

import android.content.Context
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import androidx.navigation.fragment.findNavController
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.example.healthyfood.R
import com.example.healthyfood.data.RecipesRepository
import com.example.healthyfood.data.api.RetrofitClient
import com.example.healthyfood.ui.recipes.Recipe
import com.example.healthyfood.ui.recipes.RecipesAdapter
import kotlinx.coroutines.launch

class FavoritesFragment : Fragment() {

    private lateinit var adapter: RecipesAdapter
    private val favorites = mutableListOf<Recipe>()

    override fun onCreateView(
        inflater: LayoutInflater, container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        return inflater.inflate(R.layout.fragment_favorites, container, false)
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        val rv = view.findViewById<RecyclerView>(R.id.rvFavorites)
        rv.layoutManager = LinearLayoutManager(requireContext())

        adapter = RecipesAdapter(
            favorites,
            onItemClick = { recipe ->
                val bundle = Bundle().apply { putSerializable("recipe", recipe) }
                findNavController().navigate(R.id.nav_recipe_detail, bundle)
            },
            onFavoriteToggle = { id, isFavorite ->
                RecipesRepository.saveFavoriteState(requireContext(), id, isFavorite)
                RecipesRepository.updateFavoriteCache(requireContext())

                if (!isFavorite) {
                    val index = favorites.indexOfFirst { it.id == id }
                    if (index != -1) {
                        favorites.removeAt(index)
                        adapter.notifyItemRemoved(index)
                        updateEmptyView()
                    }
                }
            }
        )
        rv.adapter = adapter

        loadFavorites()
    }

    override fun onResume() {
        super.onResume()
        loadFavorites()
    }

    private fun loadFavorites() {
        val context = requireContext()

        val cached = RecipesRepository.getFavoriteRecipesCache(context)
        if (!cached.isNullOrEmpty()) {
            favorites.clear()
            favorites.addAll(cached)
            adapter.notifyDataSetChanged()
            updateEmptyView()
        }

        if (!RecipesRepository.isNetworkAvailable(context)) return

        lifecycleScope.launch {
            val prefs = context.getSharedPreferences("favorites", Context.MODE_PRIVATE)
            val favoriteIds = prefs.all.keys
                .filter { it.startsWith("fav_") && prefs.getBoolean(it, false) }
                .mapNotNull { it.removePrefix("fav_").toIntOrNull() }

            if (favoriteIds.isEmpty()) {
                RecipesRepository.clearFavoriteCache(context)
                favorites.clear()
                adapter.notifyDataSetChanged()
                updateEmptyView()
                return@launch
            }

            val loadedRecipes = mutableListOf<Recipe>()
            for (id in favoriteIds) {
                try {
                    val wpRecipe = RetrofitClient.apiService.getRecipeById(id, embed = true)
                    val recipe = Recipe(
                        id = wpRecipe.id,
                        imageRes = 0,
                        title = wpRecipe.title.rendered.replace(Regex("<[^>]*>"), "").trim(),
                        description = wpRecipe.excerpt.rendered.replace(Regex("<[^>]*>"), "").take(100).trim() + "...",
                        imageUrl = wpRecipe.embedded?.featuredMedia?.firstOrNull()?.sourceUrl,
                        ingredients = parseStringToList(wpRecipe.acf?.ingredients),
                        steps = parseStringToList(wpRecipe.acf?.steps),
                        calories = wpRecipe.acf?.calories?.toIntOrNull() ?: 0,
                        proteins = wpRecipe.acf?.protein?.toIntOrNull() ?: 0,
                        fats = wpRecipe.acf?.fat?.toIntOrNull() ?: 0,
                        carbs = wpRecipe.acf?.carbs?.toIntOrNull() ?: 0,
                        isFavorite = true
                    )
                    loadedRecipes.add(recipe)
                } catch (e: Exception) {
                    android.util.Log.e("Favorites", "Ошибка: ${e.message}")
                }
            }

            if (loadedRecipes.isNotEmpty()) {
                RecipesRepository.saveFavoriteRecipesCache(context, loadedRecipes)
                favorites.clear()
                favorites.addAll(loadedRecipes)
                adapter.notifyDataSetChanged()
                updateEmptyView()
            }
        }
    }

    private fun updateEmptyView() {
        view?.let {
            it.findViewById<TextView>(R.id.tvEmptyFavorites)?.visibility =
                if (favorites.isEmpty()) View.VISIBLE else View.GONE
            it.findViewById<RecyclerView>(R.id.rvFavorites)?.visibility =
                if (favorites.isEmpty()) View.GONE else View.VISIBLE
        }
    }

    private fun parseStringToList(text: String?): List<String> {
        if (text.isNullOrEmpty()) return emptyList()
        return text.split("\n", "\r\n").filter { it.isNotBlank() }
    }
}