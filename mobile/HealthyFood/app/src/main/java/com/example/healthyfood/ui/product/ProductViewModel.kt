package com.example.healthyfood.ui.product

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.LiveData
import androidx.lifecycle.MutableLiveData
import androidx.lifecycle.viewModelScope
import com.example.healthyfood.data.ProductsRepository
import kotlinx.coroutines.launch

class ProductsViewModel(application: Application) : AndroidViewModel(application) {

    private val repository = ProductsRepository

    private val _products = MutableLiveData<List<Product>>()
    val products: LiveData<List<Product>> = _products

    private val _isLoading = MutableLiveData<Boolean>()
    val isLoading: LiveData<Boolean> = _isLoading

    private val _message = MutableLiveData<String?>()
    val message: LiveData<String?> = _message

    fun loadProducts() {
        viewModelScope.launch {
            _isLoading.value = true
            try {
                val apiProducts = repository.fetchProductsFromApi(getApplication())
                _products.value = apiProducts
            } catch (e: Exception) {
                _message.value = "Не удалось загрузить продукты"
            }
            _isLoading.value = false
        }
    }

    fun forceRefresh(context: android.content.Context) {
        viewModelScope.launch {
            if (!ProductsRepository.isNetworkAvailable(context)) {
                _message.value = "Включите интернет для обновления"
                return@launch
            }
            _isLoading.value = true
            ProductsRepository.clearCache(context)
            val apiProducts = repository.fetchProductsFromApi(context)
            if (apiProducts.isNotEmpty()) {
                _products.value = apiProducts
                _message.value = "Продукты успешно обновлены"
            } else {
                _message.value = "Не удалось загрузить данные"
            }
            _isLoading.value = false
        }
    }

    fun clearMessage() {
        _message.value = null
    }
}