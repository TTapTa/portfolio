package com.example.healthyfood.ui.recipes

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.LiveData
import androidx.lifecycle.MutableLiveData
import androidx.lifecycle.viewModelScope
import com.example.healthyfood.data.RecipesRepository
import kotlinx.coroutines.launch

class RecipesViewModel(application: Application) : AndroidViewModel(application) {

    private val repository = RecipesRepository
    private val _recipes = MutableLiveData<List<Recipe>>()
    val recipes: LiveData<List<Recipe>> = _recipes

    private val _isLoading = MutableLiveData<Boolean>()
    val isLoading: LiveData<Boolean> = _isLoading

    private val _message = MutableLiveData<String?>()
    val message: LiveData<String?> = _message

    fun loadRecipes() {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                val apiRecipes = repository.fetchRecipesFromApi(getApplication())
                _recipes.value = if (apiRecipes.isNotEmpty()) apiRecipes else repository.getAllRecipes(getApplication())
            } catch (e: Exception) {
                _recipes.value = repository.getAllRecipes(getApplication())
                _message.value = "Не удалось загрузить рецепты с сайта"
            }
            _isLoading.value = false
        }
    }

    fun forceRefresh(context: android.content.Context) {
        viewModelScope.launch {
            if (!RecipesRepository.isNetworkAvailable(context)) {
                _message.value = "Включите интернет для обновления"
                return@launch
            }
            _isLoading.value = true
            RecipesRepository.clearCache(context)
            val apiRecipes = repository.fetchRecipesFromApi(context)
            if (apiRecipes.isNotEmpty()) {
                _recipes.value = apiRecipes
                _message.value = "Рецепты успешно обновлены"
            } else {
                _message.value = "Не удалось загрузить данные"
            }
            _isLoading.value = false
        }
    }
    fun clearMessage() {
        _message.value = null
    }
    fun toggleFavorite(id: Int, isFavorite: Boolean) {
        repository.saveFavoriteState(getApplication(), id, isFavorite)
    }
}