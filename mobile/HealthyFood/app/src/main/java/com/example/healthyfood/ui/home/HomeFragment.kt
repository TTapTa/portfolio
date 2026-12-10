package com.example.healthyfood.ui.home

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.Fragment
import androidx.navigation.fragment.findNavController
import com.example.healthyfood.R
import com.example.healthyfood.databinding.FragmentHomeBinding
import com.google.android.material.navigation.NavigationView
import java.util.*

class HomeFragment : Fragment() {
    private var _binding: FragmentHomeBinding? = null
    private val binding get() = _binding!!
    private val tips = listOf(
        "Добавьте овощи в каждый приём пищи 🌱.\nОни богаты клетчаткой, витаминами и минералами, которые помогают поддерживать энергию и улучшают пищеварение.",
        "Пейте воду за 20–30 минут до еды 💧.\nЭто помогает контролировать аппетит, улучшает обмен веществ и поддерживает нормальный уровень гидратации.",
        "Ешьте белок на завтрак 🍳.\nЯйца, творог или йогурт дают чувство сытости надолго и помогают избежать перекусов сладостями в течение дня.",
        "Замените простые углеводы на цельные 🌾.\nЦельнозерновой хлеб, каши и бобовые дольше перевариваются, стабилизируют уровень сахара и дают больше энергии."
    )
    private val facts = listOf(
        "Орехи содержат полезные жиры ❤️.\nРегулярное употребление миндаля, грецких или фундука снижает риск сердечно‑сосудистых заболеваний и улучшает работу мозга.",
        "Брокколи богата витамином C 🥦.\nВсего одна порция может покрыть суточную норму, укрепляя иммунитет и помогая организму бороться с инфекциями.",
        "Авокадо полезно для сосудов 🥑.\nВ нём много калия и мононенасыщенных жиров, которые поддерживают здоровье сердца и снижают уровень плохого холестерина.",
        "Чёрный шоколад улучшает настроение 🍫.\nОн содержит антиоксиданты и вещества, стимулирующие выработку эндорфинов, что помогает бороться со стрессом."
    )
    override fun onCreateView(
        inflater: LayoutInflater, container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        _binding = FragmentHomeBinding.inflate(inflater, container, false)
        return binding.root
    }
    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        binding.tvGreeting.text = when (hour) {
            in 6..11 -> "Доброе утро!"
            in 12..17 -> "Добрый день!"
            in 18..22 -> "Добрый вечер!"
            else -> "Здравствуйте!"
        }
        binding.tvTipText.text = tips.random()
        binding.tvFact.text = facts.random()

        val navView = requireActivity().findViewById<NavigationView>(R.id.nav_view)
        val navController = findNavController()
        binding.btnRecipes.setOnClickListener {
            navController.navigate(R.id.nav_recipes)
            navView.setCheckedItem(R.id.nav_recipes)
        }
        binding.btnCalculator.setOnClickListener {
            navController.navigate(R.id.nav_calculator)
            navView.setCheckedItem(R.id.nav_calculator)
        }
        binding.btnProducts.setOnClickListener {
            navController.navigate(R.id.nav_products)
            navView.setCheckedItem(R.id.nav_products)
        }
        binding.btnFavorites.setOnClickListener {
            navController.navigate(R.id.nav_favorites)
            navView.setCheckedItem(R.id.nav_favorites)
        }
        val prefs = requireContext().getSharedPreferences("checklist_prefs", 0)
        val editor = prefs.edit()

        val today = java.text.SimpleDateFormat("yyyyMMdd", Locale.getDefault()).format(Date())
        val savedDate = prefs.getString("date", null)

        if (savedDate == today) {
            binding.checkWater.isChecked = prefs.getBoolean("checkWater", false)
            binding.checkVeggies.isChecked = prefs.getBoolean("checkVeggies", false)
            binding.checkWalk.isChecked = prefs.getBoolean("checkWalk", false)
            binding.checkSleep.isChecked = prefs.getBoolean("checkSleep", false)
        } else {
            editor.clear()
            editor.putString("date", today)
            editor.apply()
        }
        binding.checkWater.setOnCheckedChangeListener { _, isChecked ->
            editor.putBoolean("checkWater", isChecked).putString("date", today).apply()
        }
        binding.checkVeggies.setOnCheckedChangeListener { _, isChecked ->
            editor.putBoolean("checkVeggies", isChecked).putString("date", today).apply()
        }
        binding.checkWalk.setOnCheckedChangeListener { _, isChecked ->
            editor.putBoolean("checkWalk", isChecked).putString("date", today).apply()
        }
        binding.checkSleep.setOnCheckedChangeListener { _, isChecked ->
            editor.putBoolean("checkSleep", isChecked).putString("date", today).apply()
        }
    }

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }
}
